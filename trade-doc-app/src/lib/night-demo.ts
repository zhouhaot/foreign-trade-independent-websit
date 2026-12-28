import type { Order } from "./contracts";

// Isolated visual fixture. Never merge these records into an API response.
export const demoOrder: Order = {
  id: "demo-night", businessNo: "SO-261218", version: 1, ownerUserId: "demo",
  sourceQuoteId: "demo-quote", sourceQuoteSnapshotVersion: 2, customerConfirmationId: "demo-confirmation",
  deliveryDate: "2027-01-18", orderProgress: "PENDING_EXECUTION", documentProgress: "NOT_STARTED", paymentProgress: "UNPAID",
  createdAt: "2026-12-18T09:00:00Z", updatedAt: "2026-12-27T09:00:00Z",
  trade: {
    snapshotVersion: 2, submittedQuoteVersion: 2, quoteDate: "2026-12-15", validUntil: "2026-12-31",
    currency: "USD", tradeTerm: "FOB Shanghai", paymentTerm: "30% deposit, 70% against B/L copy",
    remark: "", totalAmount: "18600.00", frozenAt: "2026-12-18T09:00:00Z", schemaVersion: 1,
    seller: { companyProfileId: "demo-seller", companyProfileVersion: 1, legalName: "Tide Trading Co., Ltd.", address: "Shanghai", contact: "", email: "", phone: "", schemaVersion: 1 },
    customer: { customerId: "demo-customer", customerVersion: 1, nameCn: "Northbay Living", nameEn: "Northbay Living", country: "United States", address: "", contact: "", email: "", phone: "", schemaVersion: 1 },
    items: [{ lineNo: 1, product: { productId: "demo-product", productVersion: 1, sku: "NB-CHAIR", nameCn: "北湾餐椅", nameEn: "Dining chair", spec: "Oak / natural", unit: "件", hsCode: "", schemaVersion: 1 }, quantity: "300", unitPrice: "62.00", lineAmount: "18600.00", schemaVersion: 1 }],
  },
};

export type NightNode = { id: string; title: string; number: string; detail: string; tone?: "danger" | "good" | "pending"; href?: string | undefined };

export function orderNodes(order: Order, demo: boolean): NightNode[] {
  const base: NightNode[] = [
    { id: "inquiry", title: "询盘", number: demo ? "INQ-261212" : "—", detail: demo ? "客户需求 · 300 件" : "来源询盘可在报价页查看", href: demo ? undefined : `/quotes/${order.sourceQuoteId}` },
    { id: "quote", title: "报价", number: demo ? "QT-261215 · V2" : `V${order.sourceQuoteSnapshotVersion}`, detail: "客户已确认", tone: "good", href: demo ? undefined : `/quotes/${order.sourceQuoteId}` },
    { id: "order", title: "订单", number: order.businessNo ?? order.id.slice(0, 8).toUpperCase(), detail: `${order.trade.items.map((item) => `${item.quantity} ${item.product.unit}`).join(" / ")} · ${order.deliveryDate}`, tone: "good" },
  ];
  if (demo) return [...base,
    { id: "purchase", title: "采购", number: "PO-261220", detail: "已采购 240 / 300 件；尚差 60 件", tone: "danger" },
    { id: "shipment", title: "出运", number: "SHP-261226", detail: "已订舱 180 件 · 待开船", tone: "pending" },
    { id: "bill", title: "提单", number: "BL-261227", detail: "草稿待核对", tone: "pending" },
    { id: "payment", title: "收款", number: "USD 5,580.00", detail: "已收定金 · 未收 USD 13,020.00", tone: "pending" },
  ];
  return [...base, ...(["采购", "出运", "提单", "收款"] as const).map((title) => ({ id: ({ 采购: "purchase", 出运: "shipment", 提单: "bill", 收款: "payment" } as const)[title], title, number: "暂无记录", detail: "当前接口未提供关联记录" }))];
}
