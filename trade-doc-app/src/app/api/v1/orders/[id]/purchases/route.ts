import { purchaseCreateSchema } from "../../../../../../server/modules/fulfillment/dto";
import { createPurchase } from "../../../../../../server/modules/fulfillment/service";
import { fulfillmentPost } from "../../../../../../server/modules/fulfillment/http";

export const runtime = "nodejs";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return fulfillmentPost(request, params, purchaseCreateSchema, "purchaseCreate", (identity, id, input, context) => createPurchase(identity, id, input, context));
}
