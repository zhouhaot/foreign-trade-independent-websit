import { shipSchema } from "../../../../../../../../server/modules/fulfillment/dto";
import { shipBatch } from "../../../../../../../../server/modules/fulfillment/service";
import { fulfillmentPost } from "../../../../../../../../server/modules/fulfillment/http";

export const runtime = "nodejs";
export async function POST(request: Request, { params }: { params: Promise<{ id: string; resourceId: string }> }): Promise<Response> {
  return fulfillmentPost(request, params, shipSchema, "shipmentShip", (identity, id, input, context, resourceId) => shipBatch(identity, id, resourceId!, input, context));
}
