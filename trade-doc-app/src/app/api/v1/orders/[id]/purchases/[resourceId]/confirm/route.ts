import { confirmSchema } from "../../../../../../../../server/modules/fulfillment/dto";
import { confirmPurchase } from "../../../../../../../../server/modules/fulfillment/service";
import { fulfillmentPost } from "../../../../../../../../server/modules/fulfillment/http";

export const runtime = "nodejs";
export async function POST(request: Request, { params }: { params: Promise<{ id: string; resourceId: string }> }): Promise<Response> {
  return fulfillmentPost(request, params, confirmSchema, "purchaseConfirm", (identity, id, input, context, resourceId) => confirmPurchase(identity, id, resourceId!, input, context));
}
