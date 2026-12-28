"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { QuoteItemsTable } from "@/components/trade";
import { BackLink, DetailGrid, ErrorPanel, LoadingState, PageHeader } from "@/components/ui";
import { businessNo, formatMoney } from "@/lib/format";
import { demoOrder, orderNodes } from "@/lib/night-demo";
import { useResource } from "@/lib/use-resource";
import type { Order } from "@/lib/contracts";

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const demo = id === "demo-night";
  const resource = useResource<Order>(demo ? null : `/orders/${id}`);
  const [view, setView] = useState<"summary" | "canvas">(params.get("view") === "canvas" ? "canvas" : "summary");
  const [focus, setFocus] = useState("order");
  const order = demo ? demoOrder : resource.data;
  if (resource.loading && !order) return <LoadingState />;
  if (resource.error && !order) return <><BackLink href="/orders" /><ErrorPanel error={resource.error} onRetry={resource.refresh} /></>;
  if (!order) return null;
  const nodes = orderNodes(order, demo);
  const selected = nodes.find((node) => node.id === focus) ?? nodes[0]!;
  const locate = () => {
    setView("canvas"); setFocus("purchase");
    requestAnimationFrame(() => {
      const target = document.getElementById("night-node-detail");
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
    });
  };

  return <div className="night-detail"><BackLink href="/orders" /><PageHeader title={`订单 ${businessNo(order)}`}><span className="night-source">{demo ? "演示记录 · 不连接服务端" : "实时订单 · 后续单据未接入"}</span></PageHeader>
    <section className="night-detail-hero"><div><span className="night-overline">{demo ? "DEMONSTRATION / 演示" : "SALES ORDER / 销售订单"}</span><h2>{order.trade.customer.nameCn}</h2><p>{order.trade.items.map((item) => item.product.nameCn).join("、")} · {order.trade.tradeTerm}</p></div><div className="night-detail-total"><span>成交金额</span><strong>{formatMoney(order.trade.totalAmount, order.trade.currency)}</strong></div></section>
    <div className="night-view-tabs" role="group" aria-label="订单视图"><button type="button" aria-pressed={view === "summary"} onClick={() => setView("summary")}>双联订单</button><button type="button" aria-pressed={view === "canvas"} onClick={() => setView("canvas")}>关系画布</button></div>
    {view === "summary" ? <>
      <div className="night-twin"><section className="night-sheet"><div className="night-sheet-head"><span>01 / 成交约定</span><span>报价快照 V{order.sourceQuoteSnapshotVersion}</span></div><h2>订单约定</h2><dl><div><dt>客户</dt><dd>{order.trade.customer.nameCn}</dd></div><div><dt>交货日期</dt><dd>{order.deliveryDate}</dd></div><div><dt>贸易条款</dt><dd>{order.trade.tradeTerm}</dd></div><div><dt>付款条款</dt><dd>{order.trade.paymentTerm}</dd></div></dl><Link href={demo ? "/orders/demo-night" : `/quotes/${order.sourceQuoteId}`}>{demo ? "演示报价 V2" : "查看来源报价"} ↗</Link></section>
      <section className="night-sheet"><div className="night-sheet-head"><span>02 / 当前进度</span><span>{demo ? "演示" : "实时"}</span></div><h2>履约进度</h2><dl><div><dt>订单</dt><dd>{demo ? "已成交 · 待履约" : "待执行"}</dd></div><div><dt>采购</dt><dd className={demo ? "night-danger" : ""}>{demo ? "240 / 300 件 · 差 60 件" : "暂无关联记录"}</dd></div><div><dt>出运</dt><dd>{demo ? "已订舱 180 件" : "暂无关联记录"}</dd></div><div><dt>单证</dt><dd>{demo ? "提单草稿待核对" : "未开始"}</dd></div><div><dt>收款</dt><dd>{demo ? "已收 USD 5,580.00" : "未收款"}</dd></div></dl>{demo ? <button type="button" className="night-exception" onClick={locate}>采购差 60 件 · 在画布定位 ↗</button> : null}</section></div>
      <section className="night-panel"><h2>订单明细</h2><QuoteItemsTable items={order.trade.items} currency={order.trade.currency} /></section>
      <section className="night-panel"><h2>来源与记录</h2><DetailGrid items={[{ label: "报价版本", value: `V${order.sourceQuoteSnapshotVersion}` }, { label: "客户确认", value: order.customerConfirmationId }, { label: "订单版本", value: `V${order.version}` }]} /></section>
    </> : <section className="night-canvas" id="night-canvas" aria-label="订单单据关系画布"><div className="night-canvas-head"><div><span className="night-overline">DOCUMENT CHAIN / 单据链</span><h2>{order.trade.customer.nameCn}</h2></div><span>{demo ? "演示 · 只读" : "只读 · 待接入后续单据"}</span></div><div className="night-canvas-layout"><div className="night-chain" role="group" aria-label="从询盘到收款">{nodes.map((node, index) => <button key={node.id} type="button" aria-pressed={selected.id === node.id} className={`night-node ${node.tone ? `node-${node.tone}` : ""}`} onClick={() => setFocus(node.id)}><span className="night-node-index">{String(index + 1).padStart(2, "0")}</span><span><strong>{node.title}</strong><small>{node.number}</small></span>{node.tone === "danger" ? <span className="night-node-alert" aria-label="异常">!</span> : null}</button>)}</div><aside id="night-node-detail" tabIndex={-1} aria-label={`${selected.title}单据详情`} className={`night-node-detail ${selected.tone === "danger" ? "node-danger" : ""}`} aria-live="polite"><span className="night-overline">选中单据 / {selected.title}</span><h3>{selected.number}</h3><p>{selected.detail}</p>{selected.href ? <Link href={selected.href}>查看来源 ↗</Link> : null}{demo && selected.id === "purchase" ? <span className="night-danger">采购数量不足 · 差 60 件</span> : null}</aside></div><p className="night-mobile-note">手机画布只读；点击节点查看详情。</p></section>}
  </div>;
}
