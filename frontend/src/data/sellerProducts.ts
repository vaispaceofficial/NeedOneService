
export type SellerProductStatus =
  | "Active"
  | "Pending Review"
  | "Draft"
  | "Out of Stock"
  | "Inactive"
  | "Rejected";

export interface SellerProduct {
  id: string | number;
  name: string;
  category: string;
  price: number;
  originalPrice?: number;
  stock: number;
  status: SellerProductStatus;
  images: string[];
  sku: string;
  description: string;
  updatedAt?: string;

  // Admin approval information.
  adminStatus?: string;

  // Seller ownership information.
  sellerId?: string | number;
  sellerName?: string;
  sellerEmail?: string;

  // Preserve additional fields used by other app modules.
  [key: string]: unknown;
}

/* =========================================================
   SHARED STORAGE
========================================================= */

export const SELLER_PRODUCTS_STORAGE_KEY =
  "oneservice_seller_products";

export const SELLER_PRODUCTS_EVENT =
  "oneservice-seller-products-updated";

const LEGACY_SELLER_PRODUCTS_KEY =
  "oneservice-seller-products";

const VALID_STATUSES: SellerProductStatus[] = [
  "Active",
  "Pending Review",
  "Draft",
  "Out of Stock",
  "Inactive",
  "Rejected",
];

/* =========================================================
   HELPERS
========================================================= */

function isObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function normalizeStatus(
  value: unknown
): SellerProductStatus {
  const normalized = normalizeText(value);

  const matched = VALID_STATUSES.find(
    (status) =>
      normalizeText(status) === normalized
  );

  return matched ?? "Draft";
}

function isValidProduct(
  value: unknown
): value is SellerProduct {
  if (!isObject(value)) return false;

  const hasValidId =
    typeof value.id === "string" ||
    typeof value.id === "number";

  const hasValidName =
    typeof value.name === "string" &&
    value.name.trim().length > 0;

  const hasValidPrice =
    Number.isFinite(Number(value.price));

  const hasValidStock =
    Number.isFinite(Number(value.stock));

  return (
    hasValidId &&
    hasValidName &&
    hasValidPrice &&
    hasValidStock
  );
}

/**
 * Normalize product values without discarding additional fields.
 *
 * Supports older product records that may not have all
 * newer optional fields.
 *
 * Seller ownership and admin approval metadata are retained.
 */
function normalizeProduct(
  product: SellerProduct
): SellerProduct {
  const rawProduct = product as Record<string, unknown>;

  const rawImages = Array.isArray(rawProduct.images)
    ? rawProduct.images
    : typeof rawProduct.image === "string"
      ? [rawProduct.image]
      : [];

  const images = rawImages.filter(
    (image): image is string =>
      typeof image === "string" &&
      image.trim().length > 0
  );

  const originalPriceValue =
    Number(rawProduct.originalPrice);

  const hasOriginalPrice =
    rawProduct.originalPrice !== undefined &&
    rawProduct.originalPrice !== null &&
    Number.isFinite(originalPriceValue);

  return {
    ...product,

    id: product.id,

    name: String(
      product.name ?? ""
    ).trim(),

    category: String(
      product.category ?? "Other"
    ).trim() || "Other",

    price: Math.max(
      0,
      Number(product.price) || 0
    ),

    originalPrice: hasOriginalPrice
      ? Math.max(0, originalPriceValue)
      : undefined,

    stock: Math.max(
      0,
      Number(product.stock) || 0
    ),

    status: normalizeStatus(product.status),

    images,

    sku: String(
      product.sku ?? ""
    ).trim(),

    description:
      typeof product.description === "string"
        ? product.description
        : "",

    updatedAt:
      typeof product.updatedAt === "string"
        ? product.updatedAt
        : undefined,

    // Preserve seller ownership.
    sellerId: product.sellerId,
    sellerName: product.sellerName,
    sellerEmail: product.sellerEmail,

    // Preserve admin approval.
    adminStatus: product.adminStatus,
  };
}

/* =========================================================
   PARSE STORAGE
========================================================= */

function parseProductStorage(
  saved: string | null
): SellerProduct[] | null {
  if (!saved) return null;

  try {
    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) {
      return null;
    }

    return parsed
      .filter(isValidProduct)
      .map((product) =>
        normalizeProduct(product)
      );
  } catch {
    return null;
  }
}

/* =========================================================
   CURRENT SELLER IDENTITY + OWNERSHIP

   Both seller screens use this resolver so product ownership
   is consistent even when older pages wrote different profile
   storage-key variants.
========================================================= */

export interface SellerIdentity {
  id: string;
  name: string;
  email: string;
}

function readStoredObject(key: string): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    const text = String(value ?? "").trim();
    if (text) return text;
  }
  return "";
}

export function getSellerApplications(): Record<string, unknown>[] {
  if (typeof window === "undefined") return [];
  const keys = ["oneservice_seller_applications", "oneservice_seller_application", "oneservice_partner_application"];
  const merged = new Map<string, Record<string, unknown>>();
  for (const key of keys) {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) || "null");
      const records = Array.isArray(parsed) ? parsed : isObject(parsed) ? [parsed] : [];
      for (const record of records) {
        if (!isObject(record)) continue;
        const id = firstText(record.id, record.sellerId, record.applicationId);
        if (!id) continue;
        merged.set(id, { ...(merged.get(id) ?? {}), ...record, id });
      }
    } catch { /* ignore malformed legacy data */ }
  }
  return [...merged.values()];
}

/**
 * Explicit account-to-application links for accounts whose login identifier
 * differs from the contact mobile stored on the approved seller application.
 * Keep this mapping limited to confirmed links; do not infer ownership by name.
 */
const CONFIRMED_SELLER_ACCOUNT_LINKS: Record<string, string> = {
  "NOS-7386270323": "SEL-1796924499529",
};

export function getCurrentSellerApplication(): Record<string, unknown> | null {
  if (typeof window === "undefined") return null;
  const user = readStoredObject("oneservice_user");
  const profile = readStoredObject("oneservice-seller-profile") ?? readStoredObject("oneservice_seller_profile") ?? readStoredObject("oneservice_seller-profile");
  const userId = firstText(user?.id, user?.userId, user?.user_id, profile?.userId, profile?.user_id);
  const linkedApplicationId = CONFIRMED_SELLER_ACCOUNT_LINKS[userId];
  const applications = getSellerApplications();
  if (linkedApplicationId) {
    const linked = applications.find((item) => firstText(item.id, item.sellerId, item.applicationId) === linkedApplicationId);
    if (linked) return linked;
  }

  const email = firstText(profile?.email, user?.email, user?.loginEmail).toLowerCase();
  const mobile = firstText(profile?.mobile, profile?.phone, user?.mobile, user?.phone, user?.phoneNumber).replace(/\D/g, "");
  const explicitSellerId = firstText(profile?.sellerId, profile?.applicationId, profile?.id);
  return applications.find((item) => {
    const appEmail = firstText(item.email, item.contactEmail, item.sellerEmail).toLowerCase();
    const appMobile = firstText(item.mobile, item.phone, item.whatsapp).replace(/\D/g, "");
    const appUserId = firstText(item.userId, item.user_id, item.accountId);
    const appId = firstText(item.id, item.sellerId, item.applicationId);
    if (explicitSellerId && appId === explicitSellerId) return true;
    return (!!email && appEmail === email) || (!!mobile && appMobile === mobile) || (!!userId && (appUserId === userId || appId === userId));
  }) ?? (applications.length === 1 ? applications[0] : null);
}

export function getCurrentSellerIdentity(): SellerIdentity {
  if (typeof window === "undefined") return { id: "seller", name: "Seller", email: "" };
  const user = readStoredObject("oneservice_user");
  const profile = readStoredObject("oneservice-seller-profile") ?? readStoredObject("oneservice_seller_profile") ?? readStoredObject("oneservice_seller-profile");
  const email = firstText(profile?.email, user?.email, user?.loginEmail).toLowerCase();
  const mobile = firstText(profile?.mobile, profile?.phone, user?.mobile, user?.phone, user?.phoneNumber).replace(/\D/g, "");
  const explicitSellerId = firstText(profile?.sellerId, profile?.applicationId, profile?.id);
  const application = getCurrentSellerApplication() ?? undefined;
  return {
    id: firstText(application?.id, application?.sellerId, explicitSellerId, profile?.id, profile?.sellerId, user?.id, user?.userId, email, mobile, "seller"),
    name: firstText(application?.businessName, application?.contactName, application?.contactPerson, application?.fullName, profile?.businessName, profile?.contactPerson, profile?.name, user?.businessName, user?.name, user?.fullName, "Seller"),
    email: firstText(application?.email, application?.contactEmail, profile?.email, user?.email, user?.loginEmail).toLowerCase(),
  };
}

/** Remove only the currently signed-in seller application; preserve other sellers and the shared catalogue. */
export function removeCurrentSellerAccount(): void {
  if (typeof window === "undefined") return;
  const seller = getCurrentSellerIdentity();
  const user = readStoredObject("oneservice_user");
  const mobile = firstText(user?.mobile, user?.phone, user?.phoneNumber).replace(/\D/g, "");
  const email = firstText(user?.email, user?.loginEmail).toLowerCase();
  const matchesCurrent = (item: Record<string, unknown>) => {
    const id = firstText(item.id, item.sellerId, item.applicationId);
    const itemEmail = firstText(item.email, item.contactEmail, item.sellerEmail).toLowerCase();
    const itemMobile = firstText(item.mobile, item.phone, item.whatsapp).replace(/\D/g, "");
    return (!!seller.id && id === seller.id) || (!!email && itemEmail === email) || (!!mobile && itemMobile === mobile);
  };
  const remaining = getSellerApplications().filter((item) => !matchesCurrent(item));
  localStorage.setItem("oneservice_seller_applications", JSON.stringify(remaining));
  const latest = remaining[remaining.length - 1];
  if (latest) {
    localStorage.setItem("oneservice_seller_application", JSON.stringify(latest));
    localStorage.setItem("oneservice_partner_application", JSON.stringify(latest));
  } else {
    localStorage.removeItem("oneservice_seller_application");
    localStorage.removeItem("oneservice_partner_application");
  }
  ["oneservice-seller-profile", "oneservice_seller-profile", "oneservice_seller_profile"].forEach((key) => localStorage.removeItem(key));
  const workspace = readStoredObject("oneservice_workspace_role");
  if (workspace && normalizeText(workspace.role) === "seller") localStorage.removeItem("oneservice_workspace_role");
  window.dispatchEvent(new Event("oneservice-seller-change"));
  window.dispatchEvent(new Event("oneservice-workspace-change"));
  window.dispatchEvent(new Event("oneservice-seller-products-updated"));
}


/** A product belongs to this seller by stable ID, or by email for legacy records. */
export function isSellerProductOwnedBy(
  product: SellerProduct,
  seller: SellerIdentity = getCurrentSellerIdentity(),
): boolean {
  const productId = String(product.sellerId ?? "").trim().toLowerCase();
  const sellerId = String(seller.id ?? "").trim().toLowerCase();

  if (productId && sellerId && productId === sellerId) return true;

  const productEmail = String(product.sellerEmail ?? "").trim().toLowerCase();
  const sellerEmail = String(seller.email ?? "").trim().toLowerCase();
  return !!productEmail && !!sellerEmail && productEmail === sellerEmail;
}

/** Read only the current seller's records from the shared catalogue. */
export function getSellerProductsForSeller(
  seller: SellerIdentity = getCurrentSellerIdentity(),
): SellerProduct[] {
  return getSellerProducts().filter((product) =>
    isSellerProductOwnedBy(product, seller),
  );
}

/**
 * Replace this seller's catalogue records without overwriting another
 * seller's products. Product IDs are checked against cross-seller clashes.
 */
export function saveSellerProductsForSeller(
  sellerProducts: SellerProduct[],
  seller: SellerIdentity = getCurrentSellerIdentity(),
): SellerProduct[] {
  const catalogue = getSellerProducts();
  const incomingIds = new Set<string>();

  const incoming = sellerProducts.map((product) => {
    const id = String(product.id);
    if (incomingIds.has(id)) {
      throw new Error(`Duplicate product ID: ${id}`);
    }
    incomingIds.add(id);

    const existing = catalogue.find(
      (item) => String(item.id) === id,
    );
    if (existing && !isSellerProductOwnedBy(existing, seller)) {
      throw new Error("This product ID belongs to another seller.");
    }
    if (
      (product.sellerId != null || product.sellerEmail) &&
      !isSellerProductOwnedBy(product, seller)
    ) {
      throw new Error("A product cannot be saved under another seller account.");
    }

    return normalizeProduct({
      ...(existing ?? {}),
      ...product,
      sellerId: seller.id,
      sellerName: product.sellerName || seller.name,
      sellerEmail: product.sellerEmail || seller.email,
      id: product.id,
      updatedAt: product.updatedAt || new Date().toISOString(),
    });
  });

  const otherSellers = catalogue.filter(
    (product) => !isSellerProductOwnedBy(product, seller),
  );

  const updated = [...otherSellers, ...incoming];
  saveSellerProducts(updated);
  return incoming;
}

/* =========================================================
   READ PRODUCT CATALOGUE
========================================================= */

export function getSellerProducts(): SellerProduct[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const primary = localStorage.getItem(
      SELLER_PRODUCTS_STORAGE_KEY
    );

    /*
     * If the primary key exists and contains a valid array,
     * it is the authoritative catalogue—even if it is empty.
     *
     * Only use the legacy key when the primary key is absent
     * or invalid.
     */
    const primaryProducts =
      parseProductStorage(primary);

    if (primaryProducts !== null) {
      return primaryProducts;
    }

    const legacy = localStorage.getItem(
      LEGACY_SELLER_PRODUCTS_KEY
    );

    const legacyProducts =
      parseProductStorage(legacy);

    if (legacyProducts === null) {
      return [];
    }

    /*
     * Migrate legacy records into the canonical key.
     * This ensures every page reads the same catalogue.
     */
    localStorage.setItem(
      SELLER_PRODUCTS_STORAGE_KEY,
      JSON.stringify(legacyProducts)
    );

    return legacyProducts;
  } catch (error) {
    console.error(
      "Could not load seller products:",
      error
    );

    return [];
  }
}

/* =========================================================
   SAVE COMPLETE SHARED CATALOGUE
========================================================= */

export function saveSellerProducts(
  products: SellerProduct[]
): void {
  if (typeof window === "undefined") return;

  try {
    const normalized = products
      .filter(isValidProduct)
      .map((product) =>
        normalizeProduct(product)
      );

    localStorage.setItem(
      SELLER_PRODUCTS_STORAGE_KEY,
      JSON.stringify(normalized)
    );

    notifySellerProductsUpdated();
  } catch (error) {
    console.error(
      "Could not save seller products:",
      error
    );

    throw error;
  }
}

/* =========================================================
   UPDATE EXISTING PRODUCT
========================================================= */

export function updateSellerProduct(
  productId: string | number,
  updates: Partial<SellerProduct>
): SellerProduct[] {
  const products = getSellerProducts();

  const updated = products.map((product) => {
    if (
      String(product.id) !==
      String(productId)
    ) {
      return product;
    }

    return normalizeProduct({
      ...product,
      ...updates,

      // Never allow an update to replace the original ID.
      id: product.id,

      updatedAt: new Date().toISOString(),
    });
  });

  saveSellerProducts(updated);

  return updated;
}

/* =========================================================
   ADD NEW PRODUCT
========================================================= */

export function addSellerProduct(
  product: SellerProduct
): SellerProduct[] {
  const products = getSellerProducts();

  const productId = String(
    product.id
  ).trim();

  const productSku = normalizeText(
    product.sku
  );

  const duplicate = products.some((item) => {
    return (
      String(item.id).trim() === productId ||
      (
        !!productSku &&
        normalizeText(item.sku) === productSku
      )
    );
  });

  if (duplicate) {
    throw new Error(
      "A product with this ID or SKU already exists."
    );
  }

  const newProduct = normalizeProduct({
    ...product,
    updatedAt: new Date().toISOString(),
  });

  const updated = [
    ...products,
    newProduct,
  ];

  saveSellerProducts(updated);

  return updated;
}

/* =========================================================
   DELETE PRODUCT
========================================================= */

export function deleteSellerProduct(
  productId: string | number
): SellerProduct[] {
  const updated = getSellerProducts().filter(
    (product) =>
      String(product.id) !== String(productId)
  );

  saveSellerProducts(updated);

  return updated;
}

/* =========================================================
   PRODUCT APPROVAL HELPERS
========================================================= */

export function isSellerProductAdminApproved(
  product: SellerProduct
): boolean {
  return (
    normalizeText(product.adminStatus) ===
    "approved"
  );
}

export function isSellerProductInStock(
  product: SellerProduct
): boolean {
  const stock = Number(product.stock);

  return (
    Number.isFinite(stock) &&
    stock > 0
  );
}

/**
 * Product-level eligibility.
 *
 * Seller account approval is checked separately by
 * marketplaceProducts.ts.
 *
 * Pending Review is accepted only when the admin has
 * explicitly approved the product.
 */
export function getApprovedSellerProducts():
  SellerProduct[] {
  return getSellerProducts().filter((product) => {
    const approved =
      isSellerProductAdminApproved(product);

    const status = normalizeText(
      product.status
    );

    const publishable =
      status === "active" ||
      status === "pending review";

    return (
      approved &&
      publishable &&
      isSellerProductInStock(product)
    );
  });
}

/* =========================================================
   MARKETPLACE UPDATE EVENT
========================================================= */

export function notifySellerProductsUpdated(): void {
  if (typeof window === "undefined") return;

  window.dispatchEvent(
    new Event(SELLER_PRODUCTS_EVENT)
  );
}

/* =========================================================
   SUBSCRIBE TO PRODUCT CHANGES
========================================================= */

export function subscribeToSellerProducts(
  callback: (products: SellerProduct[]) => void
): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handleUpdate = () => {
    callback(getSellerProducts());
  };

  window.addEventListener(
    SELLER_PRODUCTS_EVENT,
    handleUpdate
  );

  window.addEventListener(
    "storage",
    handleUpdate
  );

  return () => {
    window.removeEventListener(
      SELLER_PRODUCTS_EVENT,
      handleUpdate
    );

    window.removeEventListener(
      "storage",
      handleUpdate
    );
  };
}
