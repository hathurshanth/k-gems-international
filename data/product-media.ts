export const productMediaKinds = ["photo", "video", "certificate"] as const;
export type ProductMediaKind = (typeof productMediaKinds)[number];
export type ProductMediaItem = {
  url: string;
  kind: ProductMediaKind;
  label: string;
  public?: boolean;
  thumbnail?: string;
};
export type LibraryAsset = ProductMediaItem & {
  id: string;
  bytes: number;
  mime: string;
  createdAt: string;
  linked: number;
  legacy?: boolean;
};
export const uploadSizeLimit = 20 * 1024 * 1024;
export const mediaAccept: Record<ProductMediaKind, string> = {
  photo: "image/jpeg,image/png,image/webp",
  video: "video/mp4,video/webm",
  certificate: "application/pdf,image/jpeg,image/png,image/webp",
};
export function publicGallery(
  items: ProductMediaItem[] = [],
): ProductMediaItem[] {
  return items.filter(
    (item) => item.kind !== "certificate" || item.public === true,
  );
}
export function productMediaItems(product: {
  gallery?: ProductMediaItem[];
  photo?: string;
  video?: string;
  certificate?: string;
  certificatePublic?: boolean;
  name?: string;
}): ProductMediaItem[] {
  if (Array.isArray(product.gallery)) return product.gallery;
  const items: ProductMediaItem[] = [];
  if (product.photo)
    items.push({
      kind: "photo",
      url: product.photo,
      label: product.name
        ? "Photograph of " + product.name
        : "Product photograph",
    });
  if (product.video)
    items.push({
      kind: "video",
      url: product.video,
      label: product.name ? "Video of " + product.name : "Product video",
    });
  if (product.certificate)
    items.push({
      kind: "certificate",
      url: product.certificate,
      label: "Certificate",
      public: product.certificatePublic === true,
    });
  return items;
}
