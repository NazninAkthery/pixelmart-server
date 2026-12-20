/** Platform commission on every successful sale. Sellers keep the rest. */
export const COMMISSION_RATE = 0.1;
export const SELLER_SHARE = 1 - COMMISSION_RATE;

export const FILE_TYPES = [
  "ZIP",
  "PDF",
  "FIG",
  "PSD",
  "AI",
  "SKETCH",
  "XD",
  "PPTX",
  "KEY",
  "EPUB",
  "OTF",
  "BLEND",
] as const;

/** Upper limit for a product's downloadable file, in bytes. */
export const MAX_PRODUCT_FILE_SIZE = 10 * 1024 * 1024;
export const MAX_IMAGE_SIZE = 4 * 1024 * 1024;

export const PRODUCT_SORTS = ["newest", "price_asc", "price_desc", "best_selling", "top_rated"] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];
