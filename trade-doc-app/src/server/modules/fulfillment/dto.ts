import { z } from "zod";
import { strictDto } from "../../shared/dto";

const decimal = z.string().regex(/^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,2})?$/);
const version = z.number().int().positive();
const text = z.string().trim().min(1);
export const purchaseCreateSchema = strictDto({
  expectedVersion: version,
  supplierId: z.uuid(),
  purchaseCurrency: z.string().regex(/^[A-Z]{3}$/),
  remark: z.string().max(2000).default(""),
  lines: z.array(strictDto({ orderLineId: z.uuid(), quantity: decimal, unitPrice: decimal })).min(1).max(100),
});
export const confirmSchema = strictDto({ expectedVersion: version, expectedOrderVersion: version, orderedOn: z.iso.date() });
export const cancelSchema = strictDto({ expectedVersion: version, expectedOrderVersion: version });
export const batchCreateSchema = strictDto({ expectedVersion: version, batchNo: text.max(100), remark: z.string().max(2000).default("") });
export const allocationSchema = strictDto({ expectedVersion: version, expectedOrderVersion: version, orderLineId: z.uuid(), quantity: decimal });
export const shipSchema = strictDto({ expectedVersion: version, expectedOrderVersion: version, shippedOn: z.iso.date() });
export const transportSchema = strictDto({ expectedVersion: version, expectedOrderVersion: version, documentType: text.max(50), documentNo: text.max(100) });
