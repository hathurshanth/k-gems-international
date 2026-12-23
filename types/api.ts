import type { Gemstone } from "../data/gemstones";

export type PublicProduct = Gemstone & {
  productType: "Gemstone" | "Fine Jewellery";
  productId: string;
  description?: string;
  newArrival: boolean;
};
export type Page<T> = {
  data: T[];
  meta: { current_page: number; last_page: number; total: number };
};
export type Receipt = { reference: string };
