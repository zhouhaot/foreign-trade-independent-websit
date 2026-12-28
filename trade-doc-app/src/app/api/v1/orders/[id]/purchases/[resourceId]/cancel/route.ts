import { cancelSchema } from "../../../../../../../../server/modules/fulfillment/dto";
import { cancelPurchase } from "../../../../../../../../server/modules/fulfillment/service";
import { fulfillmentPost } from "../../../../../../../../server/modules/fulfillment/http";

export const runtime = "nodejs";
export async function POST(request: Request, { params }: { params: Promise<{ id: string; resourceId: string }> }): Promise<Response> {
  return fulfillmentPost(request, params, cancelSchema, "purchaseCancel", (identity, id, input, context, resourceId) => cancelPurchase(identity, id, resourceId!, input, context));
}
