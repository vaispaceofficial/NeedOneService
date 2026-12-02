
import {
  accessoryCategories,
  accessoryProducts,
  type AccessoryCategory,
  type AccessoryProduct,
} from "./accessoriesProducts";

/* =========================================================
   SHARED MARKETPLACE STORAGE
========================================================= */

export const SELLER_PRODUCTS_STORAGE_KEY =
  "oneservice_seller_products";

export const SELLER_PRODUCTS_EVENT =
  "oneservice-seller-products-updated";

const SELLER_APPLICATION_KEYS = [
  "oneservice_seller_applications",
  "oneservice_seller_application",
  "oneservice_partner_application",
];

const SELLER_EVENT = "oneservice-seller-change";
const WORKSPACE_EVENT = "oneservice-workspace-change";

/* =========================================================
   TYPES
========================================================= */

export interface SharedSellerProduct {
  id: string | number;
  name: string;
  category: string;
  price: number;
  originalPrice?: number;
  stock: number;
  status: string;
  adminStatus?: string;
  images: string[];
  sku: string;
  description: string;

  highlights?: string[];

  specifications?: {
    label: string;
    value: string;
  }[];

  updatedAt?: string;

  sellerId?: string | number;
  sellerName?: string;
  sellerEmail?: string;

  [key: string]: unknown;
}

interface SellerApplication {
  id?: string | number;
  status?: string;
  approvalStatus?: string;
  applicationStatus?: string;
  sellerStatus?: string;
  accountStatus?: string;

  userId?: string | number;
  sellerId?: string | number;
  profileId?: string | number;

  contactName?: string;
  fullName?: string;
  name?: string;
  businessName?: string;
  ownerName?: string;

  email?: string;
  ownerEmail?: string;
  contactEmail?: string;
  businessEmail?: string;

  [key: string]: unknown;
}

/* =========================================================
   GENERAL HELPERS
========================================================= */

function normalize(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function normalizeStatus(value: unknown): string {
  return normalize(value)
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function normalizeId(value: unknown): string {
  return String(value ?? "").trim();
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function isObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function safeParse(value: string | null): unknown {
  if (!value) return null;

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function getFirstNonEmpty(
  ...values: unknown[]
): string {
  for (const value of values) {
    const result = String(value ?? "").trim();

    if (result) return result;
  }

  return "";
}

function getFirstDefined(
  ...values: unknown[]
): unknown {
  return values.find(
    (value) =>
      value !== undefined &&
      value !== null &&
      String(value).trim() !== ""
  );
}

/* =========================================================
   SELLER APPLICATION PARSING
========================================================= */

function isSellerRecord(
  value: unknown
): value is SellerApplication {
  if (!isObject(value)) return false;

  const identityValues = [
    value.id,
    value.userId,
    value.user_id,
    value.sellerId,
    value.seller_id,
    value.profileId,
    value.profile_id,
    value.email,
    value.ownerEmail,
    value.contactEmail,
    value.businessName,
    value.contactName,
    value.fullName,
  ];

  return identityValues.some(
    (item) => String(item ?? "").trim() !== ""
  );
}

function extractSellerRecords(
  parsed: unknown
): SellerApplication[] {
  if (Array.isArray(parsed)) {
    return parsed.filter(isSellerRecord);
  }

  if (!isObject(parsed)) return [];

  if (Array.isArray(parsed.applications)) {
    return parsed.applications.filter(isSellerRecord);
  }

  if (Array.isArray(parsed.data)) {
    return parsed.data.filter(isSellerRecord);
  }

  if (Array.isArray(parsed.sellers)) {
    return parsed.sellers.filter(isSellerRecord);
  }

  if (isObject(parsed.seller)) {
    return isSellerRecord(parsed.seller)
      ? [parsed.seller as SellerApplication]
      : [];
  }

  if (isSellerRecord(parsed)) {
    return [parsed as SellerApplication];
  }

  return Object.values(parsed).filter(isSellerRecord);
}

function parseSellerApplications(
  raw: string | null
): SellerApplication[] {
  return extractSellerRecords(safeParse(raw));
}

/* =========================================================
   SELLER APPLICATION IDENTITY
========================================================= */

function getSellerIdentityIds(
  seller: SellerApplication
): Set<string> {
  const possibleIds = [
    seller.id,
    seller.userId,
    seller.user_id,
    seller.sellerId,
    seller.seller_id,
    seller.profileId,
    seller.profile_id,
    seller.accountId,
    seller.ownerId,
  ];

  return new Set(
    possibleIds
      .map(normalizeId)
      .filter(Boolean)
  );
}

function getSellerIdentityEmails(
  seller: SellerApplication
): Set<string> {
  const possibleEmails = [
    seller.email,
    seller.ownerEmail,
    seller.contactEmail,
    seller.businessEmail,
    seller.owner_email,
    seller.contact_email,
  ];

  return new Set(
    possibleEmails
      .map(normalize)
      .filter(Boolean)
  );
}

function getSellerIdentityNames(
  seller: SellerApplication
): Set<string> {
  const possibleNames = [
    seller.businessName,
    seller.contactName,
    seller.fullName,
    seller.name,
    seller.ownerName,
  ];

  return new Set(
    possibleNames
      .map(normalize)
      .filter(Boolean)
  );
}

/* =========================================================
   MERGE SELLER APPLICATION RECORDS

   Important:
   - Same seller ID = same seller.
   - Different seller IDs = different sellers.
   - Email matching is allowed only when BOTH records
     have no seller ID.
   - Two businesses sharing one email are not merged.
========================================================= */

function mergeSellerRecords(
  existing: SellerApplication,
  incoming: SellerApplication
): SellerApplication {
  const merged: Record<string, unknown> = {
    ...existing,
  };

  Object.entries(incoming).forEach(([key, value]) => {
    if (
      value !== undefined &&
      value !== null &&
      String(value).trim() !== ""
    ) {
      merged[key] = value;
    }
  });

  return merged as SellerApplication;
}

function getSellerApplications(): SellerApplication[] {
  if (typeof window === "undefined") return [];

  try {
    const merged = new Map<string, SellerApplication>();

    SELLER_APPLICATION_KEYS.forEach((key) => {
      const records = parseSellerApplications(
        localStorage.getItem(key)
      );

      records.forEach((seller) => {
        const ids = getSellerIdentityIds(seller);
        const emails = getSellerIdentityEmails(seller);

        /*
         * First priority: exact seller identity.
         */
        const existingById = ids.size
          ? Array.from(merged.entries()).find(
              ([, existing]) => {
                const existingIds =
                  getSellerIdentityIds(existing);

                return Array.from(ids).some((id) =>
                  existingIds.has(id)
                );
              }
            )
          : undefined;

        /*
         * Email fallback is permitted only if neither
         * record contains a seller ID.
         */
        const existingByEmail =
          !existingById && ids.size === 0
            ? Array.from(merged.entries()).find(
                ([, existing]) => {
                  const existingIds =
                    getSellerIdentityIds(existing);

                  if (existingIds.size > 0) {
                    return false;
                  }

                  const existingEmails =
                    getSellerIdentityEmails(existing);

                  return Array.from(emails).some(
                    (email) =>
                      existingEmails.has(email)
                  );
                }
              )
            : undefined;

        const existingEntry =
          existingById || existingByEmail;

        const identityKey =
          existingEntry?.[0] ||
          Array.from(ids)[0] ||
          Array.from(emails)[0] ||
          `seller-${merged.size}`;

        const nextSeller = existingEntry
          ? mergeSellerRecords(
              existingEntry[1],
              seller
            )
          : seller;

        merged.set(identityKey, nextSeller);
      });
    });

    return Array.from(merged.values());
  } catch (error) {
    console.error(
      "Could not load seller applications:",
      error
    );

    return [];
  }
}

/* =========================================================
   PRODUCT SELLER IDENTITY
========================================================= */

function getProductSellerIds(
  product: SharedSellerProduct
): string[] {
  const record = product as Record<string, unknown>;

  /*
   * sellerId is the primary identifier.
   * Other fields support older product records.
   */
  const possibleIds = [
    record.sellerId,
    record.seller_id,
    record.sellerUserId,
    record.seller_user_id,
    record.userId,
    record.user_id,
    record.profileId,
    record.profile_id,
    record.ownerId,
    record.accountId,
  ];

  return possibleIds
    .map(normalizeId)
    .filter(Boolean);
}

function getProductSellerEmails(
  product: SharedSellerProduct
): string[] {
  const record = product as Record<string, unknown>;

  const possibleEmails = [
    record.sellerEmail,
    record.seller_email,
    record.ownerEmail,
    record.owner_email,
    record.contactEmail,
    record.contact_email,
  ];

  return possibleEmails
    .map(normalize)
    .filter(Boolean);
}

function getProductSellerNames(
  product: SharedSellerProduct
): string[] {
  const record = product as Record<string, unknown>;

  const possibleNames = [
    record.sellerName,
    record.seller_name,
    record.businessName,
    record.business_name,
    record.ownerName,
    record.owner_name,
  ];

  return possibleNames
    .map(normalize)
    .filter(Boolean);
}

/* =========================================================
   STRICT SELLER IDENTITY MATCHING

   Matching priority:
   1. If product has a seller ID, match exact ID only.
   2. Otherwise, use seller email.
   3. Otherwise, use seller name.

   This prevents a product belonging to one seller from
   being published under another seller just because they
   share the same email address or contact name.
========================================================= */

function productBelongsToSeller(
  product: SharedSellerProduct,
  seller: SellerApplication
): boolean {
  const sellerIds = getSellerIdentityIds(seller);
  const sellerEmails = getSellerIdentityEmails(seller);
  const sellerNames = getSellerIdentityNames(seller);

  const productIds = getProductSellerIds(product);
  const productEmails = getProductSellerEmails(product);
  const productNames = getProductSellerNames(product);

  /*
   * If the product has an ID, it must match.
   * Do not fall back to email or name after an ID mismatch.
   */
  if (productIds.length > 0) {
    return productIds.some((id) =>
      sellerIds.has(id)
    );
  }

  /*
   * Email fallback only for older records without IDs.
   */
  if (productEmails.length > 0) {
    return productEmails.some((email) =>
      sellerEmails.has(email)
    );
  }

  /*
   * Last-resort name fallback for older records.
   */
  if (productNames.length > 0) {
    return productNames.some((name) =>
      sellerNames.has(name)
    );
  }

  return false;
}

/* =========================================================
   SELLER APPROVAL
========================================================= */

function isApprovedSeller(
  seller: SellerApplication
): boolean {
  const possibleStatuses = [
    seller.status,
    seller.approvalStatus,
    seller.applicationStatus,
    seller.sellerStatus,
    seller.accountStatus,
  ];

  return possibleStatuses.some(
    (status) =>
      normalizeStatus(status) === "approved"
  );
}

function hasApprovedSellerAccount(
  product: SharedSellerProduct,
  sellers: SellerApplication[]
): boolean {
  return sellers.some(
    (seller) =>
      isApprovedSeller(seller) &&
      productBelongsToSeller(product, seller)
  );
}

/* =========================================================
   PRODUCT PUBLISHING ELIGIBILITY

   A seller product appears publicly only when:

   1. Matching seller registration is approved.
   2. Admin product approval is Approved.
   3. Product status is Active or Pending Review.
   4. Available stock is greater than zero.

   Seller approval and product approval are separate checks.
========================================================= */

function isPubliclyEligibleProduct(
  product: SharedSellerProduct,
  sellers: SellerApplication[]
): boolean {
  const sellerApproved =
    hasApprovedSellerAccount(product, sellers);

  const productRecord =
    product as Record<string, unknown>;

  const adminStatus = getFirstDefined(
    productRecord.adminStatus,
    productRecord.adminApprovalStatus,
    productRecord.approvalStatus
  );

  const adminApproved =
    normalizeStatus(adminStatus) === "approved";

  const productStatus =
    normalizeStatus(product.status);

  const productStatusAllowed = [
    "active",
    "pending review",
  ].includes(productStatus);

  const stock = Number(product.stock);

  const hasAvailableStock =
    Number.isFinite(stock) && stock > 0;

  return (
    sellerApproved &&
    adminApproved &&
    productStatusAllowed &&
    hasAvailableStock
  );
}

/* =========================================================
   READ SHARED SELLER PRODUCTS
========================================================= */

export function getSellerProducts(): SharedSellerProduct[] {
  if (typeof window === "undefined") return [];

  try {
    const saved = localStorage.getItem(
      SELLER_PRODUCTS_STORAGE_KEY
    );

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    /*
     * Support both the standard array and common
     * wrapped storage formats.
     */
    let records: unknown[] = [];

    if (Array.isArray(parsed)) {
      records = parsed;
    } else if (isObject(parsed)) {
      if (Array.isArray(parsed.products)) {
        records = parsed.products;
      } else if (Array.isArray(parsed.data)) {
        records = parsed.data;
      }
    }

    return records.filter(
      (product): product is SharedSellerProduct =>
        isObject(product) &&
        (
          typeof product.id === "string" ||
          typeof product.id === "number"
        ) &&
        typeof product.name === "string"
    );
  } catch (error) {
    console.error(
      "Could not load marketplace seller products:",
      error
    );

    return [];
  }
}

/* =========================================================
   GET APPROVED SELLER PRODUCTS
========================================================= */

export function getApprovedMarketplaceSellerProducts():
  SharedSellerProduct[] {
  const products = getSellerProducts();
  const sellers = getSellerApplications();

  return products.filter((product) =>
    isPubliclyEligibleProduct(product, sellers)
  );
}

/* =========================================================
   CONVERT SELLER PRODUCT TO MARKETPLACE PRODUCT
========================================================= */

function toMarketplaceProduct(
  product: SharedSellerProduct
): AccessoryProduct {
  const validImages = Array.isArray(product.images)
    ? product.images.filter(
        (image): image is string =>
          typeof image === "string" &&
          image.trim().length > 0
      )
    : [];

  const image = validImages[0] || "🛠️";

  const rawPrice = Number(product.price);

  const price =
    Number.isFinite(rawPrice) && rawPrice >= 0
      ? rawPrice
      : 0;

  const originalPriceValue = Number(
    product.originalPrice
  );

  const originalPrice =
    Number.isFinite(originalPriceValue) &&
    originalPriceValue > price
      ? originalPriceValue
      : price;

  const rawStock = Number(product.stock);

  const stock =
    Number.isFinite(rawStock) && rawStock > 0
      ? rawStock
      : 0;

  const category = getFirstNonEmpty(
    product.category,
    "Other"
  );

  const productName = getFirstNonEmpty(
    product.name,
    "Seller Product"
  );

  const marketplaceId =
    `seller-${String(product.id)}`;

  const description =
    typeof product.description === "string"
      ? product.description.trim()
      : "";

  const highlights = Array.isArray(product.highlights)
    ? product.highlights
        .filter(
          (item): item is string =>
            typeof item === "string" &&
            item.trim().length > 0
        )
        .map((item) => item.trim())
    : [];

  const specifications = Array.isArray(
    product.specifications
  )
    ? product.specifications
        .filter((item): item is {
          label: string;
          value: string;
        } => {
          if (!isObject(item)) return false;

          return (
            typeof item.label === "string" &&
            typeof item.value === "string" &&
            item.label.trim().length > 0 &&
            item.value.trim().length > 0
          );
        })
        .map((item) => ({
          label: item.label.trim(),
          value: item.value.trim(),
        }))
    : [];

  return {
    id: marketplaceId,

    name: productName,
    category,
    categorySlug: slugify(category),

    price,
    oldPrice: originalPrice,

    image,

    images: validImages.length
      ? validImages
      : [image],

    rating: 0,
    reviews: 0,

    badge: "Seller Product",

    description,
    highlights,
    specifications,

    inStock: stock > 0,

    fastDelivery: false,
    installationAvailable: false,

    sellerId: product.sellerId,
    sellerName: product.sellerName,
  } satisfies AccessoryProduct;
}

/* =========================================================
   PUBLIC MARKETPLACE PRODUCTS

   Static catalogue + approved seller products.
========================================================= */

export function getMarketplaceProducts():
  AccessoryProduct[] {
  const approvedSellerProducts =
    getApprovedMarketplaceSellerProducts();

  const marketplaceSellerProducts =
    approvedSellerProducts.map(
      toMarketplaceProduct
    );

  const allProducts = [
    ...accessoryProducts,
    ...marketplaceSellerProducts,
  ];

  const uniqueProducts = new Map<
    string,
    AccessoryProduct
  >();

  allProducts.forEach((product) => {
    uniqueProducts.set(
      String(product.id),
      product
    );
  });

  return Array.from(uniqueProducts.values());
}

/* =========================================================
   PUBLIC MARKETPLACE CATEGORIES
========================================================= */

export function getMarketplaceCategories():
  AccessoryCategory[] {
  const categories = [...accessoryCategories];

  const existingSlugs = new Set(
    categories.map((item) =>
      normalize(item.slug)
    )
  );

  const approvedProducts =
    getApprovedMarketplaceSellerProducts();

  approvedProducts.forEach((product) => {
    const name = getFirstNonEmpty(
      product.category
    );

    if (!name) return;

    const slug = slugify(name);

    if (
      !slug ||
      existingSlugs.has(normalize(slug))
    ) {
      return;
    }

    categories.push({
      name,
      slug,
      subcategories: [],
    });

    existingSlugs.add(normalize(slug));
  });

  return categories;
}

/* =========================================================
   MARKETPLACE UPDATE EVENTS
========================================================= */

export function notifySellerProductsUpdated(): void {
  if (typeof window === "undefined") return;

  window.dispatchEvent(
    new Event(SELLER_PRODUCTS_EVENT)
  );
}

/* =========================================================
   SUBSCRIBE TO MARKETPLACE CHANGES

   Refresh when:
   - Seller creates or edits a product.
   - Admin approves, rejects or removes a product.
   - Seller registration changes.
   - Another browser tab changes localStorage.
========================================================= */

export function subscribeToSellerProducts(
  callback: () => void
): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const events = [
    SELLER_PRODUCTS_EVENT,
    SELLER_EVENT,
    WORKSPACE_EVENT,
    "storage",
  ];

  events.forEach((eventName) => {
    window.addEventListener(
      eventName,
      callback
    );
  });

  return () => {
    events.forEach((eventName) => {
      window.removeEventListener(
        eventName,
        callback
      );
    });
  };
}
