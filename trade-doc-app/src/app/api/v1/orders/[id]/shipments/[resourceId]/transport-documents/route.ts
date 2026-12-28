import { transportSchema } from "../../../../../../../../server/modules/fulfillment/dto";
import { createTransport } from "../../../../../../../../server/modules/fulfillment/service";
import { fulfillmentPost } from "../../../../../../../../server/modules/fulfillment/http";

export const runtime = "nodejs";
export async function POST(request: Request, { params }: { params: Promise<{ id: string; resourceId: string }> }): Promise<Response> {
  return fulfillmentPost(request, params, transportSchema, "shipmentTransportCreate", (identity, id, input, context, resourceId) => createTransport(identity, id, resourceId!, input, context));
}
