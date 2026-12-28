import { allocationSchema } from "../../../../../../../../server/modules/fulfillment/dto";
import { allocateBatch } from "../../../../../../../../server/modules/fulfillment/service";
import { fulfillmentPost } from "../../../../../../../../server/modules/fulfillment/http";

export const runtime = "nodejs";
export async function POST(request: Request, { params }: { params: Promise<{ id: string; resourceId: string }> }): Promise<Response> {
  return fulfillmentPost(request, params, allocationSchema, "shipmentAllocate", (identity, id, input, context, resourceId) => allocateBatch(identity, id, resourceId!, input, context));
}
