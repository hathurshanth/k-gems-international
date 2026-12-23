import type { Gemstone } from "./gemstones";
export const salesModes = [
  "Price on request",
  "Fixed price",
  "Display only",
] as const;
export type SalesMode = (typeof salesModes)[number];
export const jewelleryCategories = [
  "Ring",
  "Earrings",
  "Pendant",
  "Necklace",
  "Bracelet",
  "Bangle",
  "Jewellery set",
  "Custom jewellery",
  "Other jewellery",
];
export const gemAttributes = [
  "Species",
  "Variety",
  "Natural or laboratory-grown",
  "Shape",
  "Clarity",
  "Transparency",
  "Dimensions",
  "Number of pieces",
];
export const jewelleryAttributes = [
  "Metal type",
  "Metal purity",
  "Gold karat",
  "Metal weight",
  "Total jewellery weight",
  "Main gemstone",
  "Main gemstone weight",
  "Secondary gemstones",
  "Number of gemstones",
  "Total gemstone weight",
  "Diamond details",
  "Ring size",
  "Jewellery dimensions",
  "Design style",
  "Hallmark information",
];
export const intents = [
  "General enquiry",
  "Price request",
  "Purchase request",
  "Showroom appointment",
  "Similar items",
] as const;
export function priceLabel(row: Pick<Gemstone, "salesMode" | "prices">) {
  if (row.salesMode === "Display only") return "Display only";
  const prices = row.prices;
  if (row.salesMode === "Fixed price" && prices)
      return (["LKR", "USD", "EUR", "GBP", "AED"] as const)
      .filter((c) => !!prices[c])
      .map(
        (c) =>
          c +
          " " +
          new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }).format(
            Number(prices[c]),
          ),
      )
      .join(" · ");
  return "Price on request";
}
export function purchaseAction(row: Gemstone) {
  if (row.status === "Sold")
    return { label: "Enquire about similar items", intent: "Similar items" };
  if (row.salesMode === "Display only" || row.status === "Reserved")
    return {
      label: "Request a private viewing",
      intent: "Showroom appointment",
    };
  if (row.salesMode === "Fixed price")
    return { label: "Request to purchase", intent: "Purchase request" };
  return { label: "Request a quotation", intent: "Price request" };
}
export function requestLink(
  row: Gemstone,
  intent = purchaseAction(row).intent,
) {
  return (
    "/enquiry?" +
    new URLSearchParams({ stone: row.reference, intent }).toString()
  );
}
