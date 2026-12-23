import { publicGallery, productMediaItems } from "../data/product-media";
import {
  resolveInventory,
  type Gemstone,
  type Publication,
} from "../data/gemstones";
import type { Fields } from "@/lib/validation";
export type RecordGem = Gemstone & {
  certificate?: string;
  certificatePublic?: boolean;
  extractionJobs?: string[];
  publicationStatus?: Publication;
  internalNotes?: string;
  createdAt?: string;
  updatedAt?: string;
  revision?: number;
};
export type Enquiry = Omit<Fields, "website"> & {
  id: string;
  reference: string;
  receivedAt: string;
  source: "website";
  stoneName?: string;
  productId?: string;
  productUrl?: string;
  intent?: string;
  demo?: boolean;
};
export type Upload = { bytes: ArrayBuffer; mime: string };
export interface Store {
  readDocument<T>(key: string, initial: T): Promise<T>;
  updateDocument<T>(
    key: string,
    initial: T,
    change: (s: T) => T,
  ): Promise<void>;
  enquiries(cursor?: string): Promise<{ items: Enquiry[]; cursor?: string }>;
  inventoryRevision(): Promise<string>;
  list(): Promise<RecordGem[]>;
  mutate(change: (rows: RecordGem[]) => RecordGem[]): Promise<void>;
  saveEnquiry(data: Enquiry): Promise<void>;
  put(key: string, media: Upload): Promise<void>;
  read(key: string): Promise<ArrayBuffer | null>;
  remove(key: string): Promise<void>;
}
export function publicRow(row: RecordGem): Gemstone {
  const {
    slug,
    name,
    reference,
    family,
    weight,
    colour,
    cut,
    origin,
    status,
    treatment,

    blurb,
    featured,
    palette,
    model,
    modelFilename,
    viewer,
    photo,
    video,
    demo,
  } = row;
  return {
    slug,
    name,
    reference,
    family,
    weight,
    colour,
    cut,
    origin,
    status,
    treatment,
    ...(row.certificatePublic
      ? {
          certification: row.certification,
          certificationStatus: row.certificationStatus,
          reportDetails: row.reportDetails,
          laboratory: row.laboratory,
          reportNumber: row.reportNumber,
          verificationUrl: row.verificationUrl,
        }
      : { certification: null }),
    blurb,
    featured,
    palette,
    model,
    modelFilename,
    viewer,
    photo,
    video,
    demo,
    productType: row.productType ?? "Gemstone",
    gallery: publicGallery(
      productMediaItems(row).map((m) =>
        !row.gallery && m.url === row.certificate && row.certificatePublic
          ? { ...m, public: true }
          : m,
      ),
    ),
    productId: row.productId,
    category: row.category,
    salesMode: row.salesMode || "Price on request",
    prices: row.salesMode === "Fixed price" ? row.prices : undefined,
    attributes: Object.fromEntries(
      Object.entries(row.attributes || {}).filter(
        ([k]) =>
          row.certificatePublic ||
          !/verification|certificate|laboratory|qr data|report (title|number)|issue date/i.test(
            k,
          ),
      ),
    ),
    stones: row.stones,
    linkedStudy: row.linkedStudy,
    delivery: row.delivery,
    hasCertificate:
      !!(!row.gallery && row.certificatePublic && row.certificate) ||
      !!row.gallery?.some((m) => m.kind === "certificate" && m.public),
  };
}
export function publicInventory(rows: RecordGem[]) {
  return resolveInventory(rows)
    .filter((g) => !g.demo)
    .map(publicRow)
    .sort((a, b) => Number(a.status === "Sold") - Number(b.status === "Sold"));
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export interface Settings {
  KG_CATALOGUE_API?: string;
  KG_EXHIBITION_API?: string;
  ADMIN_PASSWORD?: string;
  OPENAI_API_KEY?: string;
  OPENAI_DOCUMENT_MODEL?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  ENQUIRY_WEBHOOK_URL?: string;
  ENQUIRY_WEBHOOK_SECRET?: string;
  ENQUIRY_TRUSTED_IP_HEADER?: string;
}
