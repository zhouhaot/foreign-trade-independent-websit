"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type KeyboardEvent } from "react";
import { EmptyState, ErrorPanel, LoadingState, PageHeader, Pagination } from "@/components/ui";
import type { Order } from "@/lib/contracts";
import { businessNo, formatMoney } from "@/lib/format";
import { usePagedResource } from "@/lib/use-resource";

const states = ["全部", "待执行", "未收款"] as const;

export default function OrdersPage() {
  const resource = usePagedResource<Order>("/orders");
  const router = useRouter();
  const [state, setState] = useState<(typeof states)[number]>("全部");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const items = resource.data?.items ?? [];
  const filtered = items.filter((order) => state === "全部" || (state === "待执行" ? order.orderProgress === "PENDING_EXECUTION" : order.paymentProgress === "UNPAID"));
  const selected = filtered.find((order) => order.id === selectedId) ?? filtered[0];
  useEffect(() => { if (selected) document.getElementById(`order-${selected.id}`)?.scrollIntoView({ block: "nearest" }); }, [selected?.id]);

  function onRowKey(event: KeyboardEvent<HTMLButtonElement>, id: string) {
    const index = filtered.findIndex((order) => order.id === id);
    let next: number;
    if (event.key === "ArrowDown") next = Math.min(filtered.length - 1, index + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, index - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = filtered.length - 1;
    else if (event.key === "Enter") { event.preventDefault(); router.push(`/orders/${id}?view=canvas`); return; }
    else return;
    event.preventDefault();
    const nextId = filtered[next]?.id;
    if (nextId) { setSelectedId(nextId); document.getElementById(`order-${nextId}`)?.focus(); }
  }

  return <>
    <PageHeader title="订单" ><Link className="btn" href="/orders/demo-night">演示订单 ↗</Link></PageHeader>
    <form className="night-toolbar" onSubmit={(event) => { event.preventDefault(); resource.search(); }} role="search">
      <label className="night-search"><span className="sr-only">搜索订单</span><span aria-hidden="true">⌕</span><input value={resource.query} onChange={(event) => resource.setQuery(event.target.value)} placeholder="搜索单号或客户" maxLength={100} /></label>
      <button className="btn" type="submit">搜索</button><button className="btn night-reset" type="button" onClick={() => { resource.reset(); setState("全部"); setSelectedId(null); }}>重置</button>
      <span className="night-count">{resource.data ? `${resource.data.total} 笔订单` : ""}</span>
    </form>
    <div className="night-filters" aria-label="订单状态筛选">{states.map((option) => <button key={option} type="button" aria-pressed={state === option} onClick={() => { setState(option); setSelectedId(null); }}>{option}</button>)}</div>
    <ErrorPanel error={resource.error} onRetry={resource.refresh} />
    {resource.loading && !resource.data ? <LoadingState /> : <>
      {filtered.length ? <section className="night-order-layout" aria-label="订单列表和选中订单">
        <div className="night-order-list"><div className="night-order-heading"><span>订单 / 客户</span><span>交货日期</span><span>金额</span><span>进度</span></div>
          {filtered.map((order) => <div className={`night-order-row ${selected?.id === order.id ? "is-selected" : ""}`} key={order.id}>
            <button type="button" id={`order-${order.id}`} className="night-row-select" aria-label={`选择 ${businessNo(order)} ${order.trade.customer.nameCn}`} aria-pressed={selected?.id === order.id} onClick={() => setSelectedId(order.id)} onKeyDown={(event) => onRowKey(event, order.id)}><strong>{order.trade.customer.nameCn}</strong><small>{businessNo(order)}</small></button>
            <span className="night-row-date">{order.deliveryDate}</span><span className="night-row-amount">{formatMoney(order.trade.totalAmount, order.trade.currency)}</span>
            <span className="night-row-progress">{order.orderProgress === "PENDING_EXECUTION" ? "待执行" : order.orderProgress}</span>
            <Link className="night-row-open" href={`/orders/${order.id}`} aria-label={`查看 ${businessNo(order)} 详情`}>详情 ↗</Link>
          </div>)}</div>
        <aside className="night-order-preview" aria-live="polite"><span className="night-overline">当前选中</span><h2>{selected?.trade.customer.nameCn}</h2><p>{selected && businessNo(selected)}</p><dl><div><dt>订单金额</dt><dd>{selected && formatMoney(selected.trade.totalAmount, selected.trade.currency)}</dd></div><div><dt>交货日期</dt><dd>{selected?.deliveryDate}</dd></div><div><dt>单证</dt><dd>未开始</dd></div><div><dt>收款</dt><dd>未收款</dd></div></dl>{selected ? <Link className="btn btn-primary" href={`/orders/${selected.id}?view=canvas`}>查看关系画布 →</Link> : null}</aside>
      </section> : !resource.error ? <EmptyState title={resource.appliedQuery || state !== "全部" ? "没有匹配的订单" : "暂无订单"} description={resource.appliedQuery || state !== "全部" ? "调整搜索或筛选条件。" : "确认报价后生成订单。"} action={<button className="btn" onClick={() => { resource.reset(); setState("全部"); }} type="button">清空筛选</button>} /> : null}
      {resource.data ? <Pagination page={resource.data.page} totalPages={resource.data.totalPages} total={resource.data.total} onChange={resource.setPage} /> : null}
    </>}
  </>;
}
