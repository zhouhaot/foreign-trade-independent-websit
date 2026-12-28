# 采购、出运、单证、收款履约扩展契约（设计；未实施）

此为首切片之外的**追加设计**，不是 DDL/OpenAPI/业务代码或已验收功能。以 [首切片模型](DATA_MODEL.md)、[事务约定](SECURITY_AND_TRANSACTIONS.md) 和 `src/server/db/schema.ts` 为基线；现有报价确认快照、`order_version` V1、`order_line`、旧进度检查及旧接口一律不覆盖。以下新增字段和状态触发是实施候选，业务审批政策仍待确认。

## 共通约束与迁移边界

UUID 主键、snake_case 字段；金额/数量/单价 `numeric(20,2)`，API 普通十进制字符串，应用以 BigInt 百分单位计算，绝不经 JS Number 或静默四舍五入；逐行数量×单价不得有分以下余数，合计和累计不得越 `numeric(20,2)` 上界。业务日期 `date`，服务端审计时间 UTC `timestamptz`。新增可写主表沿用 `created_at`、`created_by → app_user.id`、`updated_at`、`row_version>0`，不可变行至少有 `created_at/created_by`；可修订行另有 `updated_at/row_version`。只追加 `audit_event`，每个业务写均按真实登录身份及订单归属重查、校验 CSRF、严格 DTO、`expectedVersion` CAS、`Idempotency-Key`，与 `idempotency_record` 和审计同事务；同键回放也重新鉴权。锁序：操作者/幂等键 → `sales_order` → `order_version` → 按 ID 排序的成交行 → 域父行/子行；并发争用返回 409，超量业务输入返回 422。

追加唯一键 `sales_order(id,owner_user_id)`、`order_version(order_id,id)`、`order_line(order_version_id,id)` 供复合外键使用，先查存量再非破坏性迁移，**不改**原主键、快照或已落地检查。新域父行 `(order_id,owner_user_id) → sales_order(id,owner_user_id)` 与 `(order_id,order_version_id) → order_version(order_id,id)`；新域子行 `(order_version_id,order_line_id) → order_line(order_version_id,id)`，并将父 ID、订单 ID、版本 ID 一起复合引用，避免跨单拼接。已引用资料禁止物理删除。已确认交易、客户、商品、币种、订单总额只从冻结快照/成交行读取；履约仅变新表及独立进度，不改成交快照。采购价格可与成交币种不同，但只能各自按币种展示，不得跨币种抵扣或汇总。

## 逻辑表与字段（追加建议）

除注明 `?` 的列外字段非空；每表 `id uuid` 主键及上文公共列。正数量、正金额与单价须检查精度/上限。下列 `(id,batch_id)` 等被引用组合均显式建唯一键；所有组合外键列及 `(owner_user_id,created_at,id)` 建索引。

| 域 / 表 | 字段 | 唯一、复合外键及校验 |
|---|---|---|
| 采购 `supplier` | `name_en`, `name_cn?`, `country?`, `contact?`, `enabled` | 公司共享；`id` 为身份，名称不作唯一身份；停用不删历史 |
| 采购 `purchase_order` | `order_id`, `owner_user_id`, `order_version_id`, `supplier_id`, `purchase_currency`, `status` (`DRAFT/CONFIRMED/CANCELLED`), `ordered_on?`, `remark` | `(id,order_id,order_version_id)` 唯一；订单归属及版本组合 FK、供应商/币种 FK；仅已确认有效采购计入累计 |
| 采购 `purchase_order_line` | `purchase_order_id`, `order_id`, `order_version_id`, `order_line_id`, `line_no`, `quantity`, `unit_price`, `line_amount` | `(purchase_order_id,line_no)`、`(purchase_order_id,order_line_id)` 唯一；父行 `(id,order_id,order_version_id)` 和成交版本行组合 FK；行金额精确整分 |
| 出运 `shipment_batch` | `order_id`, `owner_user_id`, `order_version_id`, `batch_no`, `status` (`DRAFT/SHIPPED`), `shipped_on?`, `origin?`, `destination?`, `remark` | `(order_id,batch_no)`、`(id,order_id,order_version_id)` 唯一；订单归属、版本组合 FK；发运后日期必填 |
| 出运 `shipment_allocation` | `shipment_batch_id`, `order_id`, `order_version_id`, `order_line_id`, `quantity` | `(shipment_batch_id,order_line_id)`、`(shipment_batch_id,id)` 唯一；父批次组合 FK、成交版本行组合 FK；仅有效已发运批次计入累计 |
| 出运 `transport_document` | `shipment_batch_id`, `order_id`, `order_version_id`, `document_type`, `document_no`, `issued_on?`, `status` (`DRAFT/ISSUED`), `remark` | `(shipment_batch_id,document_type,document_no)` 唯一；父批次组合 FK；凭证号不等于实时物流或发运事实 |
| 单证 `commercial_invoice` | `shipment_batch_id`, `order_id`, `order_version_id`, `version_no`, `status` (`DRAFT/SUBMITTED/APPROVED/REJECTED`), `is_current`, `currency`, `total_amount`, `snapshot jsonb`（含 `schemaVersion`）, `approved_at?`, `approved_by?` | `(shipment_batch_id,version_no)`、`(id,shipment_batch_id)` 唯一；当前版本每批至多一份（`is_current` 部分唯一）；批次组合 FK，币种同成交版本；批准后不可覆盖 |
| 单证 `commercial_invoice_line` | `invoice_id`, `shipment_batch_id`, `shipment_allocation_id`, `quantity`, `unit_price`, `line_amount` | `(invoice_id,shipment_allocation_id)` 唯一；`(invoice_id,shipment_batch_id)` → 发票组合键（须另建唯一键），`(shipment_batch_id,shipment_allocation_id)` → 出运分配；价格取成交行，金额整分 |
| 单证 `packing_list` | `shipment_batch_id`, `order_id`, `order_version_id`, `version_no`, `status`, `is_current`, `snapshot jsonb`（含 `schemaVersion`）, `approved_at?`, `approved_by?` | 与发票相同的批次组合 FK、当前部分唯一及 `(id,shipment_batch_id)` 唯一；受控修订新建版本，旧版不覆盖 |
| 单证 `packing_list_line` | `packing_list_id`, `shipment_batch_id`, `shipment_allocation_id`, `quantity`, `package_count?`, `net_weight?`, `gross_weight?`, `weight_unit?`, `marks?`, `remark?` | `(packing_list_id,shipment_allocation_id)` 唯一；同批箱单与分配组合 FK；数量取分配；重量非负、毛重≥净重，缺值不作零 |
| 收款 `payment_receipt` | `order_id`, `owner_user_id`, `order_version_id`, `currency`, `received_amount`, `received_on`, `reference_no?`, `status` (`RECORDED/VOID`), `remark` | `(id,order_id,order_version_id)` 唯一；订单归属与版本组合 FK；币种与成交版本一致，单据编号不能替代幂等键 |
| 收款 `payment_reconciliation` | `receipt_id`, `order_id`, `order_version_id`, `allocated_amount`, `status` (`ACTIVE/REVERSED`), `reconciled_at`, `reconciled_by` | `(receipt_id,order_id)` 有效态部分唯一；收款记录组合 FK、核销人 FK；同笔有效核销≤实收，按订单有效核销≤成交额；撤销保留原记录/审计，不直接删除 |

付款期限若另经业务确认，可追加 `order_payment_due(order_id,owner_user_id,due_on,source_note,created_at,created_by,updated_at,row_version)`（每单唯一、订单归属复合 FK）；没有该行即无明确期限。期限变动须版本核对、审计及授权，不从自由文本补写。

CI/PL 父表另须唯一 `(id,shipment_batch_id)` 才能供子行引用；行金额与成交币种在事务中核对，单独的 FK 不能验证跨行总额或币种。当前版本由事务原子切换，旧已批准版本保留审计但不再算当前资格。制作人与审核人应分别来自真实服务端身份；禁止自制自审，管理员无业务审批权，首切片主管只读边界不能默认升级为审核权。文件上传、安全扫描、正式编号、运输种类、退款/冲销和供应商维护岗位均尚未批准，不能从这些字段推断已实现。

## 硬性累计与批次口径

- 每一成交行 L：`Σ已确认有效采购行.quantity(L) ≤ order_line.quantity(L)`；全量采购为**逐行相等**，非“存在采购单”。确认前锁订单与 L；采购关单/退货规则未批准，不能隐式扣除历史。
- 每一 L：`Σ已发运有效分配.quantity(L) ≤ order_line.quantity(L)`；新批次只占用 `成交数量 − 已发运数量`，不得超剩余。草稿批次不计发运。拟要求已发运量≤有效已采购量；若允许先出运后采购须单独确认，不能暗中放宽。
- 每批 B 的当前已批准 CI、PL **各自**与 B 的分配行集合一一对应且数量逐行相等；CI 单价取成交行、币种取成交版本，只合计 B 的货值；PL 包装/重量另校验。逐批分别核对两单的版本、状态、来源、明细，再汇总全部批次；不能用全订单金额代替逐批核对，也不能用旧已批准非当前版本冒充通过。
- `ΣACTIVE 核销额(order) ≤ order_version.total_amount` 且每笔有效核销≤对应有效收款实收额；仅核销计入已收，未核销的登记不算；剩余=成交额−有效核销额，同币种。无已确认的明确付款截止日（`order_payment_due.due_on`）时显示“期限未设／不可判逾期”，`payment_term` 文本、交货日期与今日日期不能推断逾期。

## 订单状态机（候选触发；三进度独立）

当前正式 `sales_order.order_progress` 的 CHECK **只允许** `PENDING_EXECUTION`，必须经后续授权的追加迁移和 API 版本调整后才能写以下状态，不能仅凭文档执行。

| 迁移 | 同事务触发条件 | 反例 |
|---|---|---|
| `PENDING_EXECUTION` 待执行 → `PURCHASING` 采购中 | 首张有效采购单确认 | 草稿不推进 |
| `PURCHASING` → `AWAITING_SHIPMENT` 待出运 | 每一成交行采购累计等于成交数量 | 部分/超额不推进 |
| `AWAITING_SHIPMENT` → `SHIPPED` 已出运 | 每一成交行已发运分配等于成交数量，有真实批次发运日期 | 仅凭批次或运输单据不推进 |
| `SHIPPED` → `AWAITING_PAYMENT` 待收款 | 所有已发运批次的当前 CI、PL 分别核对通过 | 不能以单证总额猜测通过 |
| `AWAITING_PAYMENT` → `COMPLETED` 已完成 | 全额有效核销，且全出运/全部批次当前单证仍有效 | 仅登记收款不推进 |

订单进度为汇总投影；`document_progress`（未开始/制作中/待审/部分通过/全通过）与 `payment_progress`（未收款/部分核销/已核销）单独派生，不互相阻止业务写入。提前收款允许，待收款阶段可在同一事务连续合法推进到完成并逐边审计，但不允许直接跳边。若已完成后发生撤销/修订导致条件失效，禁止默默回退或显示虚假完成：必须先确定异常/冲销/重开策略，未获批准前拒绝破坏已完成不变量的动作。客户端不得修改进度、快照或计算金额。

## 关系画布与夜航视觉接入

```mermaid
flowchart LR
  Q[确认报价·冻结快照] --> O[订单/V1·成交行]
  O --> P[采购单·明细] --> S[出运批次·分配]
  P -.供应商引用.-> U[供应商]
  S --> T[运输单据]
  S --> CI[商业发票·批次版本]
  S --> PL[装箱单·批次版本]
  CI --> C[逐批 CI/PL 核对]
  PL --> C
  O --> R[收款记录] --> A[收款核销]
  A --> D[订单已收/剩余]
```

节点采用稳定 UUID、类型、批次、版本与币种；实线自动边只来自授权订单范围内的**实际组合外键**（如分配→成交行、CI/PL 行→批次分配、核销→收款记录），自动关联不可手改、删除或拖拽改线。人工备注建议独立 `association_note(id,order_id,owner_user_id,source_type,source_id,target_type,target_id,note,created_at,created_by)`；服务端核对来源目标同订单后仅作说明，以虚线和“人工备注·不参与计算”标注，永不影响外键、金额/数量、单证核对或进度；缺证据显示“关联待核对”，不自动推断链接。按订单归属过滤节点、计数、搜索、侧栏与导出；选择节点展示真实证据 ID/来源链。

夜航是**局部可选主题**，不是业务状态或对现有生产界面全面换肤（目前未接入）。默认保留现有视觉；参考 Demo A 的鸢尾紫主操作、薄荷青收款语义。夜航画布可用深海军蓝底、紫色选中、薄荷青已核实线、琥珀待处理、红色异常；所有状态同时以文字、线型、图例表达，自动实线、备注虚线、缺关系无连线；高对比和明显键盘焦点，不靠流光暗示已发货/已收款。缩放/筛选不修改事实或授权；不可用画布回退为可读的分组关系表。尊重 `prefers-reduced-motion`（禁流光），普通模式最多一次短动画；不借第三方地图、贸易条款或客户地址猜真实起点/路线。

## 本轮采购/出运 API 对照（2026-12-28）

| 操作 | POST 路径 | 请求主要字段 | 事务规则 |
|---|---|---|---|
| 创建采购草稿 | `/api/v1/orders/{id}/purchases` | `expectedVersion,supplierId,purchaseCurrency,remark,lines[{orderLineId,quantity,unitPrice}]` | 校验供应商与币种、成交行归属、逐行金额精确 |
| 确认采购 | `/api/v1/orders/{id}/purchases/{resourceId}/confirm` | `expectedVersion,expectedOrderVersion,orderedOn` | 锁订单及成交行，核对已确认累计，逐边推进 |
| 取消采购草稿 | `/api/v1/orders/{id}/purchases/{resourceId}/cancel` | `expectedVersion,expectedOrderVersion` | 仅草稿→CANCELLED；已确认禁止取消且不得退货冲销 |
| 新建批次 | `/api/v1/orders/{id}/shipments` | `expectedVersion,batchNo,remark` | 同订单批次号去重 |
| 分配批次 | `/api/v1/orders/{id}/shipments/{resourceId}/allocations` | `expectedVersion,expectedOrderVersion,orderLineId,quantity` | 草稿追加，同批次同成交行唯一；已发运+本批草稿不超成交行 |
| 发运批次 | `/api/v1/orders/{id}/shipments/{resourceId}/ship` | `expectedVersion,expectedOrderVersion,shippedOn` | 采购齐备、非空真实分配、已发运累计不超成交行；逐边推进 |
| 运输资料草稿 | `/api/v1/orders/{id}/shipments/{resourceId}/transport-documents` | `expectedVersion,expectedOrderVersion,documentType,documentNo` | 同批次类型及号码去重；不签发、不作为发运凭据 |

所有写接口均要求登录销售本人订单、CSRF、UUID `Idempotency-Key`；`expectedVersion` 在根级创建接口是订单版本，在子资源接口是子资源版本。响应为 `{id,orderProgress,orderVersion}`，重放返回 200 及 `Idempotency-Replayed`，不会再写审计。供应商维护权限未决，不开放创建供应商 API，须由受控数据准备导入供应商后才能创建采购单。单证/收款和关系画布仍只有设计约定，本轮不实现。

## 实施门禁

在实现前确认供应商权限、采购确认/退货、批次撤销、运输类型与签发、CI/PL 编号和审批/修订、收款退款/冲销及付款期限来源；另行签订版本化 OpenAPI、追加迁移、真实 PostgreSQL 并发/回滚/越权验收。主管首切片只读不自动获写权，禁止自制自审，管理员不获业务审批权；Demo 样例不是真实数据。

成交行 ID 由 `GET /api/v1/orders/{id}/fulfillment-lines` 提供给本人销售；返回成交行 `id`、`lineNo`、`quantity`，不更改首切片订单响应。
