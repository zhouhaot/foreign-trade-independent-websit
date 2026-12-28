import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "../../../src/server/db";
import { auditEvent, orderLine, orderVersion, purchaseOrder, salesOrder, shipmentAllocation, shipmentBatch, supplier } from "../../../src/server/db/schema";
import { createOrderFromQuote } from "../../../src/server/modules/orders/service";
import { createRequestFingerprint } from "../../../src/server/shared/idempotency";
import { resetDatabase } from "../db/reset";
import { orderCommand, orderDependencies, orderFixtureIds, orderIdentity, orderInput, seedConfirmedQuote } from "../orders/fixtures";

const enabled=process.env.TRADE_DOC_RUN_DB_TESTS==="true" && process.env.TRADE_DOC_ALLOW_TEST_RESET==="true" && Boolean(process.env.DATABASE_URL);
const vendorId="00000000-0000-4000-8000-000000000200";
const identity=orderIdentity("salesA");
function ctx(op:string,path:string,body:unknown) {return {idempotencyKey:randomUUID(),requestId:randomUUID(),requestHash:createRequestFingerprint({operationId:op,method:"POST",path,body})};}

describe.skipIf(!enabled)("fulfillment on real PostgreSQL",()=>{
  let service:typeof import("../../../src/server/modules/fulfillment/service");
  let orderId:string, lineIds:string[];
  beforeAll(async()=>{ service=await import("../../../src/server/modules/fulfillment/service"); });
  beforeEach(async()=>{
    await resetDatabase(db);
    await db.transaction(seedConfirmedQuote);
    const created=await createOrderFromQuote(identity,orderFixtureIds.quote,orderInput,orderCommand(),orderDependencies);
    orderId=created.order.id;
    const [version]=await db.select().from(orderVersion).where(eq(orderVersion.orderId,orderId));
    lineIds=(await db.select().from(orderLine).where(eq(orderLine.orderVersionId,version!.id)).orderBy(orderLine.lineNo)).map(l=>l.id);
    await db.insert(supplier).values({id:vendorId,nameEn:"Synthetic supplier",createdBy:identity.user.id});
  });
  const purchase=(lines: {orderLineId:string;quantity:string;unitPrice:string}[], expectedVersion=1) => ({expectedVersion,supplierId:vendorId,purchaseCurrency:"USD",remark:"",lines});
  const pctx=(body:unknown)=>ctx("purchaseCreate",`/api/v1/orders/${orderId}/purchases`,body);
  async function draft(lines:{orderLineId:string;quantity:string;unitPrice:string}[],version=1){const input=purchase(lines,version);return service.createPurchase(identity,orderId,input,pctx(input));}
  async function confirm(id:string,expectedOrderVersion:number, expectedVersion=1){const input={expectedVersion,expectedOrderVersion,orderedOn:"2026-01-10"};return service.confirmPurchase(identity,orderId,id,input,ctx("purchaseConfirm",`/api/v1/orders/${orderId}/purchases/${id}/confirm`,input));}
  async function batch(batchNo:string,expectedVersion:number){const input={batchNo,expectedVersion,remark:""};return service.createBatch(identity,orderId,input,ctx("shipmentCreate",`/api/v1/orders/${orderId}/shipments`,input));}
  async function allocate(id:string,orderLineId:string,quantity:string,expectedOrderVersion:number,expectedVersion:number){const input={orderLineId,quantity,expectedOrderVersion,expectedVersion};return service.allocateBatch(identity,orderId,id,input,ctx("shipmentAllocate",`/api/v1/orders/${orderId}/shipments/${id}/allocations`,input));}
  async function ship(id:string,expectedOrderVersion:number,expectedVersion:number){const input={expectedOrderVersion,expectedVersion,shippedOn:"2026-01-12"};return service.shipBatch(identity,orderId,id,input,ctx("shipmentShip",`/api/v1/orders/${orderId}/shipments/${id}/ship`,input));}
  it("rejects unsupported currency scales for purchase amounts",async()=>{
    const input={...purchase([{orderLineId:lineIds[0]!,quantity:"1.00",unitPrice:"1.50"}]),purchaseCurrency:"JPY"};
    await expect(service.createPurchase(identity,orderId,input,pctx(input))).rejects.toMatchObject({status:422,code:"INVALID_CURRENCY"});
  });
  it("exposes stable owned line IDs for purchase and shipment allocation",async()=>{
    expect(await service.getFulfillmentLines(identity,orderId)).toEqual([
      expect.objectContaining({id:lineIds[0],lineNo:1,quantity:"1.00"}),
      expect.objectContaining({id:lineIds[1],lineNo:2,quantity:"0.50"}),
    ]);
    await expect(service.getFulfillmentLines(orderIdentity("salesB"),orderId)).rejects.toMatchObject({status:404});
  });
  it("rejects wrong owner, role, foreign line and preserves frozen snapshot",async()=>{
    const before=(await db.select({snapshot:orderVersion.confirmedSnapshot}).from(orderVersion).where(eq(orderVersion.orderId,orderId)))[0];
    const input=purchase([{orderLineId:lineIds[0]!,quantity:"1.01",unitPrice:"10.00"}]);
    await expect(service.createPurchase(orderIdentity("salesB"),orderId,input,pctx(input))).rejects.toMatchObject({status:404});
    await expect(service.createPurchase(orderIdentity("boss"),orderId,input,pctx(input))).rejects.toMatchObject({status:403});
    await expect(service.createPurchase(identity,orderId,purchase([{orderLineId:randomUUID(),quantity:"0.01",unitPrice:"10.00"}]),pctx(input))).rejects.toMatchObject({status:422,code:"INVALID_ORDER_LINE"});
    await expect(service.createPurchase(identity,orderId,input,pctx(input))).rejects.toMatchObject({status:422,code:"QUANTITY_EXCEEDED"});
    expect((await db.select({snapshot:orderVersion.confirmedSnapshot}).from(orderVersion).where(eq(orderVersion.orderId,orderId)))[0]).toEqual(before);
  });
  it("two competing confirmations cannot over-purchase; each state edge audited",async()=>{
    const lines=[{orderLineId:lineIds[0]!,quantity:"0.70",unitPrice:"10.00"}];
    const first=await draft(lines),second=await draft(lines,2);
    const results=await Promise.allSettled([confirm(first.data.id,3),confirm(second.data.id,3)]);
    expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
    expect(results.find(r=>r.status==="rejected")).toMatchObject({reason:{status:409,code:"VERSION_CONFLICT"}});
    const winner=(results.find(r=>r.status==="fulfilled") as PromiseFulfilledResult<Awaited<ReturnType<typeof confirm>>>).value;
    expect(winner.data.orderProgress).toBe("PURCHASING");
    const [record]=await db.select().from(salesOrder).where(eq(salesOrder.id,orderId));
    expect(record?.rowVersion).toBe(4);
    const progress=await db.select().from(auditEvent).where(and(eq(auditEvent.resourceId,orderId),eq(auditEvent.operationId,"advanceOrderProgress")));
    expect(progress.map(p=>p.reason)).toEqual(["PENDING_EXECUTION -> PURCHASING"]);
  });
  it("requires all lines before shipment, rejects over-allocation and duplicate transport number",async()=>{
    const partial=await draft([{orderLineId:lineIds[0]!,quantity:"1.00",unitPrice:"10.00"}]);
    await confirm(partial.data.id,2);
    const early=await batch("A",3);
    await expect(ship(early.data.id,4,1)).rejects.toMatchObject({status:409});
    const remaining=await draft([{orderLineId:lineIds[1]!,quantity:"0.50",unitPrice:"10.00"}],4);
    const confirmed=await confirm(remaining.data.id,5);
    expect(confirmed.data.orderProgress).toBe("AWAITING_SHIPMENT");
    await allocate(early.data.id,lineIds[0]!,"0.60",6,1);
    await expect(allocate(early.data.id,lineIds[1]!,"0.51",7,2)).rejects.toMatchObject({status:422,code:"QUANTITY_EXCEEDED"});
    const next=await batch("B",7);
    await expect(allocate(next.data.id,lineIds[0]!,"0.40",8,1)).resolves.toMatchObject({status:200});
    const document={expectedVersion:2,expectedOrderVersion:9,documentType:"TEST",documentNo:"SYNTHETIC-001"};
    const transport=()=>service.createTransport(identity,orderId,next.data.id,document,ctx("shipmentTransportCreate",`/api/v1/orders/${orderId}/shipments/${next.data.id}/transport-documents`,document));
    const registered=await transport();
    const [event]=await db.select().from(auditEvent).where(and(eq(auditEvent.operationId,"shipmentTransportCreate"),eq(auditEvent.resourceId,registered.data.id)));
    expect(event?.resourceType).toBe("transport_document");
    await expect(service.createTransport(identity,orderId,next.data.id,{...document,expectedVersion:3,expectedOrderVersion:10},ctx("shipmentTransportCreate",`/api/v1/orders/${orderId}/shipments/${next.data.id}/transport-documents`,{...document,expectedVersion:3,expectedOrderVersion:10}))).rejects.toMatchObject({status:409});
  });
  it("ships only real allocations and never jumps the final unpaid stages",async()=>{
    const full=await draft([{orderLineId:lineIds[0]!,quantity:"1.00",unitPrice:"10.00"},{orderLineId:lineIds[1]!,quantity:"0.50",unitPrice:"10.00"}]);
    const confirmed=await confirm(full.data.id,2);
    expect(confirmed.data.orderProgress).toBe("AWAITING_SHIPMENT");
    const batchA=await batch("A",3);
    await expect(ship(batchA.data.id,4,1)).rejects.toMatchObject({status:409});
    await allocate(batchA.data.id,lineIds[0]!,"1.00",4,1);
    await allocate(batchA.data.id,lineIds[1]!,"0.50",5,2);
    const tomorrow=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
    const future={expectedOrderVersion:6,expectedVersion:3,shippedOn:tomorrow};
    await expect(service.shipBatch(identity,orderId,batchA.data.id,future,ctx("shipmentShip",`/api/v1/orders/${orderId}/shipments/${batchA.data.id}/ship`,future))).rejects.toMatchObject({status:422,code:"FUTURE_SHIPMENT"});
    const shipped=await ship(batchA.data.id,6,3);
    expect(shipped.data.orderProgress).toBe("SHIPPED");
    expect(await db.select().from(shipmentAllocation)).toHaveLength(2);
    const progresses=await db.select({reason:auditEvent.reason}).from(auditEvent).where(and(eq(auditEvent.resourceId,orderId),eq(auditEvent.operationId,"advanceOrderProgress")));
    expect(progresses.map(p=>p.reason).sort()).toEqual(["AWAITING_SHIPMENT -> SHIPPED","PENDING_EXECUTION -> PURCHASING","PURCHASING -> AWAITING_SHIPMENT"]);
    expect((await db.select().from(shipmentBatch).where(eq(shipmentBatch.id,batchA.data.id)))[0]?.shippedOn).toBe("2026-01-12");
  });
  it("serial confirmations enforce line capacity after the first commit, not only CAS",async()=>{
    const line=[{orderLineId:lineIds[0]!,quantity:"0.70",unitPrice:"10.00"}];
    const a=await draft(line),b=await draft(line,2);
    await confirm(a.data.id,3);
    await expect(confirm(b.data.id,4)).rejects.toMatchObject({status:422,code:"QUANTITY_EXCEEDED"});
    const [stillDraft]=await db.select().from(purchaseOrder).where(eq(purchaseOrder.id,b.data.id));
    expect(stillDraft?.status).toBe("DRAFT");
  });
  it("draft cancellation is retained and cannot cancel confirmed purchases",async()=>{
    const created=await draft([{orderLineId:lineIds[0]!,quantity:"1.00",unitPrice:"10.00"}]);
    const input={expectedVersion:1,expectedOrderVersion:2};
    const cancelled=await service.cancelPurchase(identity,orderId,created.data.id,input,ctx("purchaseCancel",`/api/v1/orders/${orderId}/purchases/${created.data.id}/cancel`,input));
    expect(cancelled.data.orderProgress).toBe("PENDING_EXECUTION");
    expect((await db.select().from(purchaseOrder).where(eq(purchaseOrder.id,created.data.id)))[0]?.status).toBe("CANCELLED");
    const confirmedDraft=await draft([{orderLineId:lineIds[0]!,quantity:"1.00",unitPrice:"10.00"}],3);
    await confirm(confirmedDraft.data.id,4);
    const second={expectedVersion:2,expectedOrderVersion:5};
    await expect(service.cancelPurchase(identity,orderId,confirmedDraft.data.id,second,ctx("purchaseCancel",`/api/v1/orders/${orderId}/purchases/${confirmedDraft.data.id}/cancel`,second))).rejects.toMatchObject({status:409});
  });
  it("different keys racing for the same remaining shipment quantity serialize safely",async()=>{
    const full=await draft([{orderLineId:lineIds[0]!,quantity:"1.00",unitPrice:"10.00"},{orderLineId:lineIds[1]!,quantity:"0.50",unitPrice:"10.00"}]);
    await confirm(full.data.id,2);
    const first=await batch("A",3),second=await batch("B",4);
    await allocate(first.data.id,lineIds[0]!,"0.70",5,1);
    const contenders=await Promise.allSettled([allocate(second.data.id,lineIds[0]!,"0.70",6,1),allocate(second.data.id,lineIds[0]!,"0.70",6,1)]);
    expect(contenders.every(r=>r.status==="rejected")).toBe(true);
    expect(contenders.every(r=>r.status==="rejected" && r.reason.code==="QUANTITY_EXCEEDED")).toBe(true);
    const shipped=await ship(first.data.id,6,2);
    expect(shipped.data.orderProgress).toBe("AWAITING_SHIPMENT");
    await expect(allocate(second.data.id,lineIds[0]!,"0.70",7,1)).rejects.toMatchObject({status:422,code:"QUANTITY_EXCEEDED"});
    expect((await db.select().from(shipmentBatch).where(eq(shipmentBatch.status,"SHIPPED")))).toHaveLength(1);
  });
  it("same idempotency key replays without changing progress or audit",async()=>{
    const input=purchase([{orderLineId:lineIds[0]!,quantity:"1.00",unitPrice:"10.00"}]);
    const context=pctx(input);
    const first=await service.createPurchase(identity,orderId,input,context);
    const second=await service.createPurchase(identity,orderId,input,context);
    expect(second).toMatchObject({status:200,replayed:true,data:first.data});
    expect((await db.select().from(purchaseOrder))).toHaveLength(1);
    await expect(service.createPurchase(orderIdentity("salesB"),orderId,input,context)).rejects.toMatchObject({status:404});
  });

  it("composite foreign keys reject mismatched order ownership",async()=>{
    const [version]=await db.select({id:orderVersion.id}).from(orderVersion).where(eq(orderVersion.orderId,orderId));
    await expect(db.insert(purchaseOrder).values({
      id:randomUUID(),orderId,ownerUserId:orderIdentity("salesB").user.id,
      orderVersionId:version!.id,supplierId:vendorId,purchaseCurrency:"USD",createdBy:identity.user.id,
    })).rejects.toMatchObject({cause:{code:"23503",constraint_name:"purchase_order_owner_fk"}});
  });

});
