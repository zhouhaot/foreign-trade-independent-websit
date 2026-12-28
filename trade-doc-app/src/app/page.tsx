"use client";

import Link from "next/link";
import { EmptyState, ErrorPanel, LoadingState, PageHeader } from "@/components/ui";
import type { Inquiry, Order, Page, Quote } from "@/lib/contracts";
import { businessNo, formatMoney } from "@/lib/format";
import { useResource } from "@/lib/use-resource";

export default function HomePage() {
  const orders = useResource<Page<Order>>( "/orders?page=1&pageSize=20&q=");
  const inquiries = useResource<Page<Inquiry>>("/inquiries?page=1&pageSize=20&q=");
  const quotes = useResource<Page<Quote>>("/quotes?page=1&pageSize=20&q=");
  const error = orders.error ?? inquiries.error ?? quotes.error;
  const loading = !orders.data && !inquiries.data && !quotes.data && (orders.loading || inquiries.loading || quotes.loading);
  const list = orders.data?.items ?? [];
  const scope = `最近 ${list.length} 笔`;
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = list.filter((order) => order.deliveryDate >= today).sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  const alerts = [
    { title: "异常", count: 0, caption: "当前订单接口未提供异常记录", href: "/orders", tone: "danger" },
    { title: "交期", count: upcoming.length, caption: `${scope}中待关注交期`, href: "/orders", tone: "gold" },
    { title: "开船", count: 0, caption: "出运记录暂未接入", href: "/orders", tone: "blue" },
    { title: "收款", count: list.filter((order) => order.paymentProgress === "UNPAID").length, caption: `${scope}中未收款 · 未标逾期`, href: "/orders", tone: "green" },
  ];
  return <>
    <section className="night-hero"><div className="night-hero-inner"><span className="night-overline">OPERATIONS / 业务工作台</span><PageHeader title="工作台" /><div className="night-hero-actions"><Link className="btn btn-primary" href="/orders">查看订单 <span aria-hidden="true">↗</span></Link><Link href="/orders/demo-night" className="night-link">查看演示单据链 →</Link></div></div></section>
    <ErrorPanel error={error} onRetry={() => { orders.refresh(); inquiries.refresh(); quotes.refresh(); }} />
    {loading ? <LoadingState /> : <>
      <div className="night-section-heading"><h2>待办观察</h2><span>仅按当前页订单汇总</span></div>
      <section className="night-alert-grid" aria-label="待办分类">{alerts.map((item) => <Link className={`night-alert alert-${item.tone}`} href={item.href} key={item.title}><span>{item.title}</span><strong>{item.count}</strong><small>{item.caption}</small></Link>)}</section>
      <section className="night-panel"><div className="night-section-heading"><h2>订单动态</h2><Link href="/orders">全部订单 →</Link></div>
        {list.length ? <div className="night-lines">{list.map((order) => <Link className="night-line" key={order.id} href={`/orders/${order.id}`}><span className="night-line-main"><strong>{order.trade.customer.nameCn}</strong><small>{businessNo(order)} · 交期 {order.deliveryDate}</small></span><span className="night-line-money">{formatMoney(order.trade.totalAmount, order.trade.currency)}</span><span className="night-line-status">{order.paymentProgress === "UNPAID" ? "未收款" : order.paymentProgress} <span aria-hidden="true">↗</span></span></Link>)}</div>
        : <EmptyState title="暂无订单动态" description="已确认报价生成订单后，这里会显示实时记录。" action={<Link className="btn" href="/orders/demo-night">查看独立演示订单</Link>} />}</section>
      <div className="night-section-heading"><h2>业务入口</h2></div><div className="night-shortcuts"><Link href="/inquiries">询盘 <span>{inquiries.data?.items.filter((item) => item.status === "FOLLOWING").length ?? "—"} 待跟进 ↗</span></Link><Link href="/quotes">报价 <span>{quotes.data?.items.filter((item) => item.status === "AWAITING_CUSTOMER").length ?? "—"} 待确认 ↗</span></Link></div>
    </>}
  </>;
}
