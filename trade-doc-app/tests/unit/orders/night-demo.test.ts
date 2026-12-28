import { describe, expect, it } from "vitest";
import { demoOrder, orderNodes } from "../../../src/lib/night-demo";

describe("night order document chain", () => {
  it("keeps the synthetic chain isolated from real order records", () => {
    const sample = orderNodes(demoOrder, true);
    expect(sample.map((node) => node.title)).toEqual(["询盘", "报价", "订单", "采购", "出运", "提单", "收款"]);
    expect(sample.find((node) => node.id === "purchase")?.tone).toBe("danger");
    expect(orderNodes({ ...demoOrder, trade: { ...demoOrder.trade, items: [{ ...demoOrder.trade.items[0]!, quantity: "4", product: { ...demoOrder.trade.items[0]!.product, unit: "箱" } }] } }, false)[2]?.detail).toContain("4 箱");
    const real = orderNodes({ ...demoOrder, id: "real-order" }, false);
    expect(real.slice(3).every((node) => node.number === "暂无记录")).toBe(true);
    expect(real.some((node) => node.tone === "danger")).toBe(false);
  });
});
