import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks=vi.hoisted(()=>({ authorizeRequest:vi.fn(), createPurchase:vi.fn() }));
vi.mock("../../../src/server/auth",async(importOriginal)=>({ ...await importOriginal<typeof import("../../../src/server/auth")>(), authorizeRequest:mocks.authorizeRequest }));
vi.mock("../../../src/server/modules/fulfillment/service",()=>({ createPurchase:mocks.createPurchase }));
import { invalidCsrf } from "../../../src/server/auth/errors";
import { POST } from "../../../src/app/api/v1/orders/[id]/purchases/route";

const orderId="00000000-0000-4000-8000-000000000210";
const body={expectedVersion:1,supplierId:"00000000-0000-4000-8000-000000000200",purchaseCurrency:"USD",remark:"",lines:[{orderLineId:"00000000-0000-4000-8000-000000000211",quantity:"1.00",unitPrice:"10.00"}]};
const identity={sessionId:"00000000-0000-4000-8000-000000000201",user:{id:"00000000-0000-4000-8000-000000000002",role:"sales"}};
function call(input:unknown=body,key=true){return POST(new Request(`http://localhost/api/v1/orders/${orderId}/purchases`,{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-TOKEN":"test",...(key?{"Idempotency-Key":"00000000-0000-4000-8000-000000000301"}:{})},body:JSON.stringify(input)}),{params:Promise.resolve({id:orderId})});}
beforeEach(()=>{vi.clearAllMocks();mocks.authorizeRequest.mockResolvedValue(identity);mocks.createPurchase.mockResolvedValue({data:{id:"00000000-0000-4000-8000-000000000220",orderProgress:"PENDING_EXECUTION",orderVersion:2},status:201,replayed:false});});
describe("fulfillment HTTP boundary",()=>{
  it("authorizes sales with CSRF and forwards immutable fingerprint",async()=>{expect((await call()).status).toBe(201);expect(mocks.authorizeRequest).toHaveBeenCalledWith(expect.any(Request),{roles:["sales"],csrf:true});expect(mocks.createPurchase).toHaveBeenCalledWith(identity,orderId,body,expect.objectContaining({idempotencyKey:"00000000-0000-4000-8000-000000000301",requestHash:expect.any(String)}));});
  it("rejects missing key and unknown owner field",async()=>{expect((await call(body,false)).status).toBe(400);expect((await call({...body,ownerUserId:identity.user.id})).status).toBe(400);expect(mocks.createPurchase).not.toHaveBeenCalled();});
  it("returns CSRF rejection without invoking service",async()=>{mocks.authorizeRequest.mockRejectedValue(invalidCsrf());const response=await call();expect(response.status).toBe(403);expect(mocks.createPurchase).not.toHaveBeenCalled();});
});
