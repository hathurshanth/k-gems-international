import { readApi, requestApi } from "../lib/api/client";
import type { Receipt } from "../types/api";
import type { Fields } from "../lib/validation";
import { ApiError } from "../server/storage";

export async function submitEnquiry(
  base: string,
  fields: Fields,
  intent: string,
  startedAt: unknown,
  productSlug?: string,
) {
  const response = await requestApi(base, "enquiries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, intent, startedAt, productSlug }),
  });
  if (response.status === 422)
    throw new ApiError(
      422,
      "Check the enquiry details and product availability.",
    );
  const result = await readApi<Receipt>(response);
  if (!result.reference) throw new ApiError(502, "Missing enquiry reference.");
  return result.reference;
}
