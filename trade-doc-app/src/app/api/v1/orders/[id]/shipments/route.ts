import { batchCreateSchema } from "../../../../../../server/modules/fulfillment/dto";
import { createBatch } from "../../../../../../server/modules/fulfillment/service";
import { fulfillmentPost } from "../../../../../../server/modules/fulfillment/http";

export const runtime = "nodejs";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return fulfillmentPost(request, params, batchCreateSchema, "shipmentCreate", (identity, id, input, context) => createBatch(identity, id, input, context));
}
