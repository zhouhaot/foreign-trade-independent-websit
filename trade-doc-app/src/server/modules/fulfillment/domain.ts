import { ApiError } from "../../shared/errors";
import { decimalToMinorUnits } from "../../shared/money";

export type Progress = "PENDING_EXECUTION" | "PURCHASING" | "AWAITING_SHIPMENT" | "SHIPPED";
export interface TradeLine { id: string; quantity: string }
export interface QuantityLine { orderLineId: string; quantity: string }

export function checkCapacity(trade: readonly TradeLine[], consumed: readonly QuantityLine[], proposed: readonly QuantityLine[]): boolean {
  const totals = new Map(trade.map((line) => [line.id, { limit: decimalToMinorUnits(line.quantity), used: 0n }]));
  for (const line of [...consumed, ...proposed]) {
    const total = totals.get(line.orderLineId);
    if (!total) throw new ApiError(422, "INVALID_ORDER_LINE", "明细不属于该成交订单");
    total.used += decimalToMinorUnits(line.quantity, { allowZero: false });
    if (total.used > total.limit) throw new ApiError(422, "QUANTITY_EXCEEDED", "累计数量超过成交行数量");
  }
  return [...totals.values()].every((item) => item.used === item.limit);
}

export function nextProgress(current: Progress, purchasedAll: boolean, shippedAll: boolean, hasPurchase: boolean): Progress[] {
  const edges: Progress[] = [];
  if (current === "PENDING_EXECUTION" && hasPurchase) { edges.push("PURCHASING"); current = "PURCHASING"; }
  if (current === "PURCHASING" && purchasedAll) { edges.push("AWAITING_SHIPMENT"); current = "AWAITING_SHIPMENT"; }
  if (current === "AWAITING_SHIPMENT" && shippedAll) edges.push("SHIPPED");
  return edges;
}
