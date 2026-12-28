import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import type { z } from "zod";
import type { AuthIdentity } from "../../auth";
import { db, withTransaction, type DbTransaction } from "../../db";
import { auditEvent, currencyCatalog, idempotencyRecord, orderLine, orderVersion, purchaseOrder, purchaseOrderLine, salesOrder, shipmentAllocation, shipmentBatch, supplier, transportDocument } from "../../db/schema";
import { ApiError } from "../../shared/errors";
import { calculateLineAmount, normalizeDecimal } from "../../shared/money";
import { lockActorIdempotencyKey } from "../../shared/transactions";
import { checkCapacity, nextProgress, type Progress, type QuantityLine, type TradeLine } from "./domain";
import type { allocationSchema, batchCreateSchema, cancelSchema, confirmSchema, purchaseCreateSchema, shipSchema, transportSchema } from "./dto";

type PurchaseInput = z.output<typeof purchaseCreateSchema>;
type ConfirmInput = z.output<typeof confirmSchema>;
type CancelInput = z.output<typeof cancelSchema>;
type BatchInput = z.output<typeof batchCreateSchema>;
type AllocationInput = z.output<typeof allocationSchema>;
type ShipInput = z.output<typeof shipSchema>;
type TransportInput = z.output<typeof transportSchema>;
export interface CommandContext { idempotencyKey: string; requestHash: string; requestId: string }
export interface CommandResult { data: { id: string; orderProgress: Progress; orderVersion: number }; status: 200 | 201; replayed: boolean }
type LockedOrder = { id: string; ownerUserId: string; rowVersion: number; orderProgress: Progress; versionId: string };

function conflict(message: string, currentVersion?: number): never {
  throw new ApiError(409, "STATE_CONFLICT", message, { ...(currentVersion === undefined ? {} : { currentVersion }) });
}
async function lockOrder(tx: DbTransaction, identity: AuthIdentity, id: string): Promise<LockedOrder> {
  if (identity.user.role !== "sales") throw new ApiError(403, "FORBIDDEN_ROLE", "当前岗位无权修改履约");
  const rows = await tx.select().from(salesOrder).where(and(eq(salesOrder.id, id), eq(salesOrder.ownerUserId, identity.user.id))).limit(1).for("update");
  const order = rows[0];
  if (!order) throw new ApiError(404, "NOT_FOUND", "订单不存在或不在当前数据范围");
  const versions = await tx.select({ id: orderVersion.id }).from(orderVersion).where(and(eq(orderVersion.orderId, id), eq(orderVersion.versionNo, 1))).limit(1);
  if (!versions[0]) throw new Error("Order version missing");
  return { id, ownerUserId: order.ownerUserId, rowVersion: order.rowVersion, orderProgress: order.orderProgress, versionId: versions[0].id };
}
async function tradeLines(tx: DbTransaction, order: LockedOrder): Promise<TradeLine[]> {
  return tx.select({ id: orderLine.id, quantity: orderLine.quantity }).from(orderLine).where(eq(orderLine.orderVersionId, order.versionId)).orderBy(asc(orderLine.id)).for("update");
}
async function purchases(tx: DbTransaction, order: LockedOrder): Promise<QuantityLine[]> {
  return tx.select({ orderLineId: purchaseOrderLine.orderLineId, quantity: purchaseOrderLine.quantity }).from(purchaseOrderLine).innerJoin(purchaseOrder, eq(purchaseOrder.id, purchaseOrderLine.purchaseOrderId)).where(and(eq(purchaseOrder.orderId,order.id),eq(purchaseOrder.status,"CONFIRMED")));
}
async function shipments(tx: DbTransaction, order: LockedOrder): Promise<QuantityLine[]> {
  return tx.select({ orderLineId: shipmentAllocation.orderLineId, quantity: shipmentAllocation.quantity }).from(shipmentAllocation).innerJoin(shipmentBatch,eq(shipmentBatch.id,shipmentAllocation.shipmentBatchId)).where(and(eq(shipmentBatch.orderId,order.id),eq(shipmentBatch.status,"SHIPPED")));
}
async function advance(tx: DbTransaction, order: LockedOrder, identity: AuthIdentity, requestId: string) {
  const lines = await tradeLines(tx,order);
  const confirmed = await purchases(tx,order);
  const shipped = await shipments(tx,order);
  const purchasedAll = checkCapacity(lines,confirmed,[]);
  const shippedAll = checkCapacity(lines,shipped,[]);
  const edges = nextProgress(order.orderProgress,purchasedAll,shippedAll,confirmed.length > 0);
  let current = order.orderProgress;
  for (const edge of edges) {
    await tx.insert(auditEvent).values({ id: randomUUID(), actorUserId: identity.user.id, operationId: "advanceOrderProgress", resourceType: "order", resourceId: order.id, requestId, beforeVersion: order.rowVersion, afterVersion: order.rowVersion + 1, reason: `${current} -> ${edge}` });
    current = edge;
  }
  return current;
}
async function command(identity: AuthIdentity, orderId: string, expectedOrderVersion: number, context: CommandContext, operationId: string, run: (tx: DbTransaction, order: LockedOrder) => Promise<{ id: string; status: 200 | 201; beforeVersion: number | null; afterVersion: number }>): Promise<CommandResult> {
  return withTransaction(async (tx) => {
    await lockActorIdempotencyKey(tx, identity.user.id, context.idempotencyKey);
    const existing = await tx.select().from(idempotencyRecord).where(and(eq(idempotencyRecord.actorUserId,identity.user.id),eq(idempotencyRecord.idempotencyKey,context.idempotencyKey))).limit(1);
    const order = await lockOrder(tx,identity,orderId);
    if (existing[0]) {
      if (existing[0].requestHash !== context.requestHash) throw new ApiError(409,"IDEMPOTENCY_CONFLICT","幂等键已用于其他请求");
      return { data: { id: existing[0].resourceId, orderProgress: order.orderProgress, orderVersion: order.rowVersion }, status: 200, replayed: true };
    }
    if (order.rowVersion !== expectedOrderVersion) throw new ApiError(409,"VERSION_CONFLICT","订单版本已变化",{ currentVersion: order.rowVersion });
    const result = await run(tx,order);
    const progress = await advance(tx,order,identity,context.requestId);
    const updated = await tx.update(salesOrder).set({ orderProgress: progress, updatedAt: new Date(), rowVersion: order.rowVersion + 1 }).where(and(eq(salesOrder.id,order.id),eq(salesOrder.ownerUserId,identity.user.id),eq(salesOrder.rowVersion,expectedOrderVersion))).returning({ id: salesOrder.id });
    if (updated.length !== 1) conflict("订单版本已变化",order.rowVersion);
    await tx.insert(idempotencyRecord).values({ id:randomUUID(),actorUserId:identity.user.id,idempotencyKey:context.idempotencyKey,operationId,requestHash:context.requestHash,resourceId:result.id,responseStatus:result.status,createdAt:new Date() });
    await tx.insert(auditEvent).values({ id:randomUUID(),actorUserId:identity.user.id,operationId,resourceType: operationId.startsWith("purchase") ? "purchase_order" : operationId === "shipmentTransportCreate" ? "transport_document" : "shipment_batch",resourceId:result.id,requestId:context.requestId,beforeVersion:result.beforeVersion,afterVersion:result.afterVersion });
    return { data: { id: result.id, orderProgress: progress, orderVersion: order.rowVersion + 1 },status:result.status,replayed:false };
  });
}

export async function getFulfillmentLines(identity: AuthIdentity, orderId: string) {
  if (identity.user.role !== "sales") throw new ApiError(403, "FORBIDDEN_ROLE", "当前岗位无权读取履约明细");
  const orders = await db.select({ versionId: orderVersion.id }).from(salesOrder)
    .innerJoin(orderVersion, and(eq(orderVersion.orderId, salesOrder.id), eq(orderVersion.versionNo, 1)))
    .where(and(eq(salesOrder.id, orderId), eq(salesOrder.ownerUserId, identity.user.id))).limit(1);
  if (!orders[0]) throw new ApiError(404, "NOT_FOUND", "订单不存在或不在当前数据范围");
  return db.select({ id: orderLine.id, lineNo: orderLine.lineNo, quantity: orderLine.quantity })
    .from(orderLine).where(eq(orderLine.orderVersionId, orders[0].versionId)).orderBy(asc(orderLine.lineNo));
}

export async function createPurchase(identity: AuthIdentity, orderId: string, input: PurchaseInput, context: CommandContext) {
  return command(identity,orderId,input.expectedVersion,context,"purchaseCreate",async(tx,order)=>{
    const [vendor] = await tx.select({ id:supplier.id }).from(supplier).where(and(eq(supplier.id,input.supplierId),eq(supplier.enabled,true))).limit(1);
    if (!vendor) throw new ApiError(422,"INVALID_SUPPLIER","供应商不存在或已停用");
    const [currency] = await tx.select({ code:currencyCatalog.code }).from(currencyCatalog).where(and(eq(currencyCatalog.code,input.purchaseCurrency),eq(currencyCatalog.enabled,true),eq(currencyCatalog.amountScale,2))).limit(1);
    if (!currency) throw new ApiError(422,"INVALID_CURRENCY","采购币种不可用");
    const lines = await tradeLines(tx,order);
    const seen = new Set<string>();
    const requested = input.lines.map((line)=>{
      if (seen.has(line.orderLineId)) throw new ApiError(422,"DUPLICATE_LINE","采购明细重复");
      seen.add(line.orderLineId);
      return { orderLineId:line.orderLineId,quantity:normalizeDecimal(line.quantity,{allowZero:false}),unitPrice:normalizeDecimal(line.unitPrice,{allowZero:false}) };
    });
    checkCapacity(lines,[],requested);
    const id = randomUUID();
    await tx.insert(purchaseOrder).values({ id,orderId,ownerUserId:identity.user.id,orderVersionId:order.versionId,supplierId:input.supplierId,purchaseCurrency:input.purchaseCurrency,remark:input.remark,createdBy:identity.user.id });
    await tx.insert(purchaseOrderLine).values(requested.map((line,index)=>({ id:randomUUID(),purchaseOrderId:id,orderId,orderVersionId:order.versionId,orderLineId:line.orderLineId,lineNo:index+1,quantity:line.quantity,unitPrice:line.unitPrice,lineAmount:calculateLineAmount(line.quantity,line.unitPrice,`/lines/${index}`),createdBy:identity.user.id })));
    return { id,status:201,beforeVersion:null,afterVersion:1 };
  });
}
async function lockedPurchase(tx:DbTransaction, order:LockedOrder, id:string, expectedVersion:number) {
  const [purchase] = await tx.select().from(purchaseOrder).where(and(eq(purchaseOrder.id,id),eq(purchaseOrder.orderId,order.id),eq(purchaseOrder.ownerUserId,order.ownerUserId))).limit(1).for("update");
  if (!purchase) throw new ApiError(404,"NOT_FOUND","采购单不存在或不在当前范围");
  if (purchase.rowVersion !== expectedVersion) throw new ApiError(409,"VERSION_CONFLICT","采购单版本已变化",{currentVersion:purchase.rowVersion});
  return purchase;
}
export async function confirmPurchase(identity:AuthIdentity,orderId:string,id:string,input:ConfirmInput,context:CommandContext) {
  return command(identity,orderId,input.expectedOrderVersion,context,"purchaseConfirm",async(tx,order)=>{
    const purchase=await lockedPurchase(tx,order,id,input.expectedVersion);
    if(purchase.status!=="DRAFT") conflict("采购单不是待确认草稿");
    const lines=await tradeLines(tx,order);
    const used=await purchases(tx,order);
    const proposed=await tx.select({orderLineId:purchaseOrderLine.orderLineId,quantity:purchaseOrderLine.quantity}).from(purchaseOrderLine).where(eq(purchaseOrderLine.purchaseOrderId,id));
    checkCapacity(lines,used,proposed);
    await tx.update(purchaseOrder).set({status:"CONFIRMED",orderedOn:input.orderedOn,rowVersion:purchase.rowVersion+1,updatedAt:new Date()}).where(eq(purchaseOrder.id,id));
    return {id,status:200,beforeVersion:purchase.rowVersion,afterVersion:purchase.rowVersion+1};
  });
}
export async function cancelPurchase(identity:AuthIdentity,orderId:string,id:string,input:CancelInput,context:CommandContext) {
  return command(identity,orderId,input.expectedOrderVersion,context,"purchaseCancel",async(tx,order)=>{
    const purchase=await lockedPurchase(tx,order,id,input.expectedVersion);
    if(purchase.status!=="DRAFT") conflict("已确认采购不可取消，退货政策未批准");
    await tx.update(purchaseOrder).set({status:"CANCELLED",rowVersion:purchase.rowVersion+1,updatedAt:new Date()}).where(eq(purchaseOrder.id,id));
    return {id,status:200,beforeVersion:purchase.rowVersion,afterVersion:purchase.rowVersion+1};
  });
}
export async function createBatch(identity:AuthIdentity,orderId:string,input:BatchInput,context:CommandContext) {
  return command(identity,orderId,input.expectedVersion,context,"shipmentCreate",async(tx,order)=>{
    const existing=await tx.select({id:shipmentBatch.id}).from(shipmentBatch).where(and(eq(shipmentBatch.orderId,orderId),eq(shipmentBatch.batchNo,input.batchNo))).limit(1);
    if(existing.length) conflict("批次号已存在");
    const id=randomUUID();
    await tx.insert(shipmentBatch).values({id,orderId,ownerUserId:identity.user.id,orderVersionId:order.versionId,batchNo:input.batchNo,remark:input.remark,createdBy:identity.user.id});
    return {id,status:201,beforeVersion:null,afterVersion:1};
  });
}
async function lockedBatch(tx:DbTransaction,order:LockedOrder,id:string,expectedVersion:number) {
  const [batch]=await tx.select().from(shipmentBatch).where(and(eq(shipmentBatch.id,id),eq(shipmentBatch.orderId,order.id),eq(shipmentBatch.ownerUserId,order.ownerUserId))).limit(1).for("update");
  if(!batch) throw new ApiError(404,"NOT_FOUND","批次不存在或不在当前范围");
  if(batch.rowVersion!==expectedVersion) throw new ApiError(409,"VERSION_CONFLICT","批次版本已变化",{currentVersion:batch.rowVersion});
  return batch;
}
export async function allocateBatch(identity:AuthIdentity,orderId:string,id:string,input:AllocationInput,context:CommandContext) {
  return command(identity,orderId,input.expectedOrderVersion,context,"shipmentAllocate",async(tx,order)=>{
    const batch=await lockedBatch(tx,order,id,input.expectedVersion);
    if(batch.status!=="DRAFT") conflict("已发运批次不可再分配");
    const lines=await tradeLines(tx,order);
    const prior=await tx.select({orderLineId:shipmentAllocation.orderLineId,quantity:shipmentAllocation.quantity}).from(shipmentAllocation).where(eq(shipmentAllocation.shipmentBatchId,id));
    if(prior.some((line)=>line.orderLineId===input.orderLineId)) conflict("该批次成交行已分配");
    const proposed={orderLineId:input.orderLineId,quantity:normalizeDecimal(input.quantity,{allowZero:false})};
    const reserved=await tx.select({orderLineId:shipmentAllocation.orderLineId,quantity:shipmentAllocation.quantity}).from(shipmentAllocation).where(eq(shipmentAllocation.orderId,orderId));
    checkCapacity(lines,reserved,[proposed]);
    await tx.insert(shipmentAllocation).values({id:randomUUID(),shipmentBatchId:id,orderId,orderVersionId:order.versionId,...proposed,createdBy:identity.user.id});
    await tx.update(shipmentBatch).set({rowVersion:batch.rowVersion+1,updatedAt:new Date()}).where(eq(shipmentBatch.id,id));
    return {id,status:200,beforeVersion:batch.rowVersion,afterVersion:batch.rowVersion+1};
  });
}
export async function shipBatch(identity:AuthIdentity,orderId:string,id:string,input:ShipInput,context:CommandContext) {
  return command(identity,orderId,input.expectedOrderVersion,context,"shipmentShip",async(tx,order)=>{
    const batch=await lockedBatch(tx,order,id,input.expectedVersion);
    if(batch.status!=="DRAFT") conflict("批次已经发运");
    if(input.shippedOn > new Date().toISOString().slice(0,10)) throw new ApiError(422,"FUTURE_SHIPMENT","发运日期不能晚于今日");
    if(order.orderProgress!=="AWAITING_SHIPMENT") conflict("采购未齐，不允许发运");
    const lines=await tradeLines(tx,order);
    const allocations=await tx.select({orderLineId:shipmentAllocation.orderLineId,quantity:shipmentAllocation.quantity}).from(shipmentAllocation).where(eq(shipmentAllocation.shipmentBatchId,id));
    if(!allocations.length) conflict("无实际分配不能发运");
    checkCapacity(lines,await shipments(tx,order),allocations);
    await tx.update(shipmentBatch).set({status:"SHIPPED",shippedOn:input.shippedOn,rowVersion:batch.rowVersion+1,updatedAt:new Date()}).where(eq(shipmentBatch.id,id));
    return {id,status:200,beforeVersion:batch.rowVersion,afterVersion:batch.rowVersion+1};
  });
}
export async function createTransport(identity:AuthIdentity,orderId:string,id:string,input:TransportInput,context:CommandContext) {
  return command(identity,orderId,input.expectedOrderVersion,context,"shipmentTransportCreate",async(tx,order)=>{
    const batch=await lockedBatch(tx,order,id,input.expectedVersion);
    if(batch.status!=="DRAFT") conflict("已发运批次不可更改运输资料");
    const existing=await tx.select({id:transportDocument.id}).from(transportDocument).where(and(eq(transportDocument.shipmentBatchId,id),eq(transportDocument.documentType,input.documentType),eq(transportDocument.documentNo,input.documentNo))).limit(1);
    if(existing.length) conflict("运输单号已存在");
    const documentId=randomUUID();
    await tx.insert(transportDocument).values({id:documentId,shipmentBatchId:id,orderId,orderVersionId:order.versionId,documentType:input.documentType,documentNo:input.documentNo,createdBy:identity.user.id});
    await tx.update(shipmentBatch).set({rowVersion:batch.rowVersion+1,updatedAt:new Date()}).where(eq(shipmentBatch.id,id));
    return {id:documentId,status:201,beforeVersion:null,afterVersion:1};
  });
}
