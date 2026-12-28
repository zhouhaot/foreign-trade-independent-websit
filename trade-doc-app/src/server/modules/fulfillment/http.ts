import { z } from "zod";
import { authErrorResponse, authorizeRequest, type AuthIdentity } from "../../auth";
import { readJsonDto } from "../../shared/dto";
import { handleApi, jsonResponse, parseIdempotencyKey, parseResourceId } from "../../shared/http";
import { createRequestFingerprint } from "../../shared/idempotency";
import type { CommandContext, CommandResult } from "./service";

export async function fulfillmentPost<S extends z.ZodType>(request: Request, params: Promise<{ id: string; resourceId?: string }>, schema: S, operationId: string, action: (identity: AuthIdentity, orderId: string, input: z.output<S>, context: CommandContext, resourceId?: string) => Promise<CommandResult>): Promise<Response> {
  let identity;
  try { identity = await authorizeRequest(request, { roles: ["sales"], csrf: true }); }
  catch (error) { return authErrorResponse(error); }
  return handleApi(async (requestId) => {
    const values = await params;
    const orderId = parseResourceId(values.id);
    const resourceId = values.resourceId === undefined ? undefined : parseResourceId(values.resourceId);
    const input = await readJsonDto(request, schema);
    const idempotencyKey = parseIdempotencyKey(request.headers);
    const url = new URL(request.url);
    const result = await action(identity, orderId, input, {
      idempotencyKey, requestId,
      requestHash: createRequestFingerprint({ operationId, method: "POST", path: url.pathname, query: url.searchParams, body: input, decimalPaths: ["/quantity", "/lines/*/quantity", "/lines/*/unitPrice"] }),
    }, resourceId);
    return jsonResponse(result.data, { status: result.status, requestId, replayed: result.replayed });
  });
}
