import { describe, expect, it } from "vitest";
import { checkCapacity, nextProgress } from "../../../src/server/modules/fulfillment/domain";

const lines = [{ id: "A", quantity: "1.00" }, { id: "B", quantity: "0.50" }];
describe("fulfillment limits and adjacent progress", () => {
  it("rejects over-purchase, over-allocation and wrong order line", () => {
    expect(() => checkCapacity(lines,[{orderLineId:"A",quantity:"0.90"}],[{orderLineId:"A",quantity:"0.11"}])).toThrowError(expect.objectContaining({status:422,code:"QUANTITY_EXCEEDED"}));
    expect(() => checkCapacity(lines,[],[{orderLineId:"foreign",quantity:"0.01"}])).toThrowError(expect.objectContaining({status:422,code:"INVALID_ORDER_LINE"}));
  });
  it("requires each trade line, not just an aggregate sum", () => {
    expect(checkCapacity(lines,[],[{orderLineId:"A",quantity:"1.00"}])).toBe(false);
    expect(checkCapacity(lines,[],[{orderLineId:"A",quantity:"1.00"},{orderLineId:"B",quantity:"0.50"}])).toBe(true);
  });
  it("cannot skip an edge or advance from an unqualified draft", () => {
    expect(nextProgress("PENDING_EXECUTION",false,false,false)).toEqual([]);
    expect(nextProgress("PENDING_EXECUTION",false,false,true)).toEqual(["PURCHASING"]);
    expect(nextProgress("PENDING_EXECUTION",true,false,true)).toEqual(["PURCHASING","AWAITING_SHIPMENT"]);
    expect(nextProgress("PURCHASING",true,true,true)).toEqual(["AWAITING_SHIPMENT","SHIPPED"]);
  });
});
