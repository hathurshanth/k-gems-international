import { families, type GemFamily } from "@/data/gemstones";
import type { InventoryRecord } from "./client";

const textLimits = {
  name: 100,
  category: 100,
  colour: 70,
  cut: 80,
  origin: 160,
  treatment: 160,
  blurb: 1400,
  laboratory: 160,
  reportNumber: 160,
  reportDetails: 1000,
  verificationUrl: 1000,
} as const;
const attributes: Record<string, string> = {
  "Mineral species": "Species",
  "Gemstone variety": "Variety",
  Classification: "Natural or laboratory-grown",
  Measurements: "Dimensions",
  Hallmark: "Hallmark information",
};

/** Automatic imports fill blanks. A deliberately approved correction can replace a value. */
export function applyImportedFields(
  record: InventoryRecord,
  fields: Record<string, string>,
  jobId: string,
  auto: boolean,
): InventoryRecord {
  const next = { ...record, attributes: { ...record.attributes } };
  let changed = false;
  for (const [source, value] of Object.entries(fields)) {
    if (!value.trim()) continue;
    let key = source === "Verification URL" ? "verificationUrl" : source;
    if (key === "specimenName") {
      if (record.productType === "Fine Jewellery") continue;
      key = "name";
    }
    if (Object.hasOwn(textLimits, key)) {
      const field = key as keyof typeof textLimits;
      if (key === "verificationUrl") {
        try {
          const url = new URL(value);
          if (url.protocol !== "https:" || url.username || url.password)
            continue;
        } catch {
          continue;
        }
      }
      if (value.length > textLimits[field] || (auto && next[field]?.trim()))
        continue;
      next[field] = value;
    } else if (key === "weight") {
      const weight = value.replace(/\s*ct$/i, "").trim();
      if (
        !/^\d{1,7}(\.\d{1,4})?$/.test(weight) ||
        Number(weight) <= 0 ||
        (auto && next.weight.trim())
      )
        continue;
      next.weight = weight;
    } else {
      if (key === "family") {
        const family = families
          .slice(1)
          .find((f) => f.toLowerCase() === value.toLowerCase());
        if (family) {
          if (auto && next.family) continue;
          next.family = family as GemFamily;
          changed = true;
          continue;
        }
        key = "Mineral family";
      }
      const attr = Object.hasOwn(attributes, key) ? attributes[key] : key;
      if (
        attr.length > 100 ||
        ["constructor", "prototype", "__proto__"].includes(attr) ||
        (auto && next.attributes[attr]?.trim())
      )
        continue;
      next.attributes[attr] = value;
    }
    changed = true;
  }
  if (!changed) return record;
  return {
    ...next,
    extractionJobs: [...new Set([...(record.extractionJobs || []), jobId])],
  };
}
