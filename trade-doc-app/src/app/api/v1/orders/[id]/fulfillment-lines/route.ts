import { authErrorResponse, authorizeRequest } from "@/server/auth";
import { getFulfillmentLines } from "@/server/modules/fulfillment/service";
import { handleApi, jsonResponse, parseResourceId } from "@/server/shared";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  let identity;
  try { identity = await authorizeRequest(request, { roles: ["sales"] }); }
  catch (error) { return authErrorResponse(error); }
  return handleApi(async (requestId) => {
    const { id } = await params;
    const lines = await getFulfillmentLines(identity, parseResourceId(id));
    return jsonResponse(lines, { requestId });
  });
}
