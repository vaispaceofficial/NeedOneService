
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    AlertCircle,
    ArrowUpRight,
    BarChart3,
    Building2,
    CalendarDays,
    CheckCircle2,
    Clock3,
    ExternalLink,
    Eye,
    Filter,
    Image as ImageIcon,
    IndianRupee,
    Megaphone,
    MousePointerClick,
    Pause,
    Play,
    RefreshCw,
    Search,
    Trash2,
    XCircle,
} from "lucide-react";

import "./Advertisements.css";

type AdvertisementStatus =
    | "Pending"
    | "Active"
    | "Paused"
    | "Rejected"
    | "Completed";

type Advertisement = {
    id: string;
    vendorId?: string;
    vendorIdentity?: string;
    vendorName: string;
    title: string;
    description?: string;
    image?: string;
    destinationUrl?: string;
    contactNumber?: string;
    category?: string;
    subcategory?: string;
    status: AdvertisementStatus;
    isPublished?: boolean;
    submittedAt?: string;
    publishedAt?: string;
    start_date?: string;
    end_date?: string;
    impressions: number;
    views: number;
    clicks: number;
    revenue: number;
};

type VendorProfile = Record<string, unknown> & {
    id?: string;
    vendorId?: string;
    mobile?: string;
    phone?: string;
    email?: string;
    advertisementRequests?: Record<string, unknown>[];
    publishedAdvertisements?: Record<string, unknown>[];
};

const ADS_STORAGE_KEY = "oneservice_city_ads";
const VENDORS_STORAGE_KEY = "oneservice_vendors";

const STATUS_FILTERS = [
    "All",
    "Pending",
    "Active",
    "Paused",
    "Rejected",
    "Completed",
];

const getVendorIdentity = (vendor: VendorProfile): string =>
    String(
        vendor.vendorId ||
        vendor.id ||
        vendor.mobile ||
        vendor.phone ||
        vendor.email ||
        "",
    ).trim().toLowerCase();

const safeParseArray = (value: string | null): Record<string, unknown>[] => {
    if (!value) return [];

    try {
        const parsed: unknown = JSON.parse(value);

        return Array.isArray(parsed)
            ? parsed.filter(
                (item): item is Record<string, unknown> =>
                    Boolean(
                        item &&
                        typeof item === "object" &&
                        !Array.isArray(item),
                    ),
            )
            : [];
    } catch {
        return [];
    }
};

const getString = (value: unknown, fallback = ""): string =>
    typeof value === "string" ? value : fallback;

const getNumber = (value: unknown): number => {
    const number = Number(value ?? 0);
    return Number.isFinite(number) ? number : 0;
};

/*
 * Old VendorHub submissions used "Published".
 * They are treated as Pending here so that an old submission
 * is not automatically considered admin-approved.
 */
const normalizeStatus = (value: unknown): AdvertisementStatus => {
    const status = String(value || "Pending").trim().toLowerCase();

    switch (status) {
        case "active":
        case "approved":
            return "Active";

        case "paused":
        case "suspended":
            return "Paused";

        case "rejected":
            return "Rejected";

        case "completed":
        case "expired":
            return "Completed";

        case "pending":
        case "published":
        default:
            return "Pending";
    }
};

const normalizeAdvertisement = (
    raw: Record<string, unknown>,
): Advertisement => {
    return {
        id: String(raw.id || `ad_${Date.now()}_${Math.random()}`),
        vendorId: getString(raw.vendorId),
        vendorIdentity: getString(raw.vendorIdentity),
        vendorName: getString(
            raw.vendorName || raw.business_name || raw.advertiser_name,
            "Local business",
        ),
        title: getString(raw.title, "Untitled advertisement"),
        description: getString(raw.description),
        image: getString(raw.image || raw.image_url),
        destinationUrl: getString(
            raw.destinationUrl || raw.destination_url || raw.application_url,
        ),
        contactNumber: getString(raw.contactNumber),
        category: getString(raw.category),
        subcategory: getString(raw.subcategory),
        status: normalizeStatus(raw.status),
        isPublished: raw.isPublished === true,
        submittedAt: getString(
            raw.submittedAt || raw.created_at || raw.submitted_at,
        ),
        publishedAt: getString(raw.publishedAt || raw.published_at),
        start_date: getString(raw.start_date),
        end_date: getString(raw.end_date),
        impressions: getNumber(raw.impressions),
        views: getNumber(raw.views),
        clicks: getNumber(raw.clicks),
        revenue: getNumber(raw.revenue),
    };
};

const readAdvertisements = (): Advertisement[] => {
    const records = safeParseArray(
        localStorage.getItem(ADS_STORAGE_KEY),
    );

    return records.map(normalizeAdvertisement);
};

const formatNumber = (value: number): string =>
    new Intl.NumberFormat("en-IN", {
        maximumFractionDigits: 0,
    }).format(value);

const formatCurrency = (value: number): string =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(value);

const formatDate = (value?: string): string => {
    if (!value) return "Not specified";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Not specified";

    return new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(date);
};

const getStatusClass = (status: AdvertisementStatus): string =>
    status.toLowerCase();

/*
 * Keep the shared vendor collection in sync with moderation.
 * This mirrors the vendor profile structure used by VendorHub.
 */
const syncVendorAdvertisement = (
    ad: Advertisement,
    status: AdvertisementStatus,
): void => {
    const rawVendors = safeParseArray(
        localStorage.getItem(VENDORS_STORAGE_KEY),
    );

    const identity = (
        ad.vendorIdentity ||
        ad.vendorId ||
        ""
    ).trim().toLowerCase();

    const updatedVendors = rawVendors.map((rawVendor) => {
        const vendor = rawVendor as VendorProfile;
        const vendorIdentity = getVendorIdentity(vendor);

        if (!identity || vendorIdentity !== identity) {
            return rawVendor;
        }

        const updateAd = (item: Record<string, unknown>) => {
            if (String(item.id) !== ad.id) return item;

            return {
                ...item,
                status,
                isPublished: status === "Active",
                ...(status === "Active"
                    ? { publishedAt: ad.publishedAt || new Date().toISOString() }
                    : {}),
            };
        };

        const requests = Array.isArray(vendor.advertisementRequests)
            ? vendor.advertisementRequests.map(updateAd)
            : [];

        const published = Array.isArray(vendor.publishedAdvertisements)
            ? vendor.publishedAdvertisements.map(updateAd)
            : [];

        const updatedVendor: VendorProfile = {
            ...vendor,
            advertisementRequests: requests,
            publishedAdvertisements:
                status === "Active"
                    ? [
                        ...published.filter(
                            (item) => String(item.id) !== ad.id,
                        ),
                        {
                            ...ad,
                            status,
                            isPublished: true,
                            publishedAt: ad.publishedAt || new Date().toISOString(),
                        },
                    ]
                    : published.filter(
                        (item) => String(item.id) !== ad.id,
                    ),
        };

        return updatedVendor;
    });

    localStorage.setItem(
        VENDORS_STORAGE_KEY,
        JSON.stringify(updatedVendors),
    );

    /*
     * Update the currently signed-in vendor profile as well,
     * when it belongs to the same vendor.
     */
    const updateSingleProfile = (storageKey: string) => {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;

        try {
            const profile = JSON.parse(raw) as VendorProfile;

            if (!identity || getVendorIdentity(profile) !== identity) {
                return;
            }

            const updateAd = (item: Record<string, unknown>) =>
                String(item.id) === ad.id
                    ? {
                        ...item,
                        status,
                        isPublished: status === "Active",
                        ...(status === "Active"
                            ? {
                                publishedAt:
                                    ad.publishedAt || new Date().toISOString(),
                            }
                            : {}),
                    }
                    : item;

            const requests = Array.isArray(profile.advertisementRequests)
                ? profile.advertisementRequests.map(updateAd)
                : [];

            const published = Array.isArray(profile.publishedAdvertisements)
                ? profile.publishedAdvertisements.map(updateAd)
                : [];

            const updatedProfile = {
                ...profile,
                advertisementRequests: requests,
                publishedAdvertisements:
                    status === "Active"
                        ? [
                            ...published.filter(
                                (item) => String(item.id) !== ad.id,
                            ),
                            {
                                ...ad,
                                status,
                                isPublished: true,
                                publishedAt:
                                    ad.publishedAt || new Date().toISOString(),
                            },
                        ]
                        : published.filter(
                            (item) => String(item.id) !== ad.id,
                        ),
            };

            localStorage.setItem(
                storageKey,
                JSON.stringify(updatedProfile),
            );
        } catch {
            // Ignore malformed profile data without breaking moderation.
        }
    };

    updateSingleProfile("oneservice_vendor");
    updateSingleProfile("oneservice_user");

    window.dispatchEvent(new Event("oneservice-city-ads-change"));
    window.dispatchEvent(new Event("oneservice-vendor-change"));
    window.dispatchEvent(new Event("oneservice-vendors-change"));
};

export default function AdvertisementsPage() {
    const [advertisements, setAdvertisements] = useState<Advertisement[]>([]);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [loading, setLoading] = useState(true);
    const [actionMessage, setActionMessage] = useState("");

    const loadAdvertisements = useCallback(() => {
        setLoading(true);

        try {
            setAdvertisements(readAdvertisements());
        } catch (error) {
            console.error("Unable to load advertisements:", error);
            setAdvertisements([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAdvertisements();

        const handleAdsChange = () => loadAdvertisements();
        const handleStorageChange = (event: StorageEvent) => {
            if (!event.key || event.key === ADS_STORAGE_KEY) {
                loadAdvertisements();
            }
        };

        window.addEventListener(
            "oneservice-city-ads-change",
            handleAdsChange,
        );
        window.addEventListener("storage", handleStorageChange);

        return () => {
            window.removeEventListener(
                "oneservice-city-ads-change",
                handleAdsChange,
            );
            window.removeEventListener("storage", handleStorageChange);
        };
    }, [loadAdvertisements]);

    const filteredAdvertisements = useMemo(() => {
        const query = search.trim().toLowerCase();

        return advertisements.filter((ad) => {
            const matchesStatus =
                statusFilter === "All" || ad.status === statusFilter;

            const matchesSearch = [
                ad.title,
                ad.vendorName,
                ad.category,
                ad.subcategory,
                ad.description,
            ].some((value) => value?.toLowerCase().includes(query));

            return matchesStatus && matchesSearch;
        });
    }, [advertisements, search, statusFilter]);

    const stats = useMemo(() => {
        return advertisements.reduce(
            (result, ad) => {
                result.total += 1;

                if (ad.status === "Pending") result.pending += 1;
                if (ad.status === "Active") result.active += 1;
                if (ad.status === "Completed") result.completed += 1;

                result.impressions += ad.impressions;
                result.views += ad.views;
                result.clicks += ad.clicks;
                result.revenue += ad.revenue;

                return result;
            },
            {
                total: 0,
                pending: 0,
                active: 0,
                completed: 0,
                impressions: 0,
                views: 0,
                clicks: 0,
                revenue: 0,
            },
        );
    }, [advertisements]);

    const ctr =
        stats.impressions > 0
            ? (stats.clicks / stats.impressions) * 100
            : 0;

    const updateAdvertisement = (
        id: string,
        nextStatus: AdvertisementStatus,
    ) => {
        const existing = advertisements.find((ad) => ad.id === id);
        if (!existing) return;

        const updatedAd: Advertisement = {
            ...existing,
            status: nextStatus,
            isPublished: nextStatus === "Active",
            ...(nextStatus === "Active"
                ? { publishedAt: existing.publishedAt || new Date().toISOString() }
                : {}),
        };

        const nextAdvertisements = advertisements.map((ad) =>
            ad.id === id ? updatedAd : ad,
        );

        setAdvertisements(nextAdvertisements);

        localStorage.setItem(
            ADS_STORAGE_KEY,
            JSON.stringify(nextAdvertisements),
        );

        syncVendorAdvertisement(updatedAd, nextStatus);

        setActionMessage(
            nextStatus === "Active"
                ? "Advertisement approved and activated."
                : nextStatus === "Rejected"
                    ? "Advertisement rejected."
                    : nextStatus === "Paused"
                        ? "Advertisement paused."
                        : nextStatus === "Completed"
                            ? "Advertisement marked as completed."
                            : "Advertisement updated.",
        );
    };

    const deleteAdvertisement = (ad: Advertisement) => {
        const confirmed = window.confirm(
            `Delete "${ad.title}" permanently? This will remove it from the advertisement list.`,
        );

        if (!confirmed) return;

        const nextAdvertisements = advertisements.filter(
            (item) => item.id !== ad.id,
        );

        setAdvertisements(nextAdvertisements);

        localStorage.setItem(
            ADS_STORAGE_KEY,
            JSON.stringify(nextAdvertisements),
        );

        /*
         * Remove the deleted ad from the matching vendor profile copies.
         */
        const removeFromProfile = (storageKey: string) => {
            const raw = localStorage.getItem(storageKey);
            if (!raw) return;

            try {
                const profile = JSON.parse(raw) as VendorProfile;
                const identity = (
                    ad.vendorIdentity ||
                    ad.vendorId ||
                    ""
                ).trim().toLowerCase();

                if (!identity || getVendorIdentity(profile) !== identity) {
                    return;
                }

                localStorage.setItem(
                    storageKey,
                    JSON.stringify({
                        ...profile,
                        advertisementRequests: (
                            profile.advertisementRequests || []
                        ).filter((item) => String(item.id) !== ad.id),
                        publishedAdvertisements: (
                            profile.publishedAdvertisements || []
                        ).filter((item) => String(item.id) !== ad.id),
                    }),
                );
            } catch {
                // Ignore malformed profile data.
            }
        };

        const vendors = safeParseArray(
            localStorage.getItem(VENDORS_STORAGE_KEY),
        );

        const identity = (
            ad.vendorIdentity ||
            ad.vendorId ||
            ""
        ).trim().toLowerCase();

        const updatedVendors = vendors.map((vendor) => {
            const profile = vendor as VendorProfile;

            if (!identity || getVendorIdentity(profile) !== identity) {
                return vendor;
            }

            return {
                ...profile,
                advertisementRequests: (
                    profile.advertisementRequests || []
                ).filter((item) => String(item.id) !== ad.id),
                publishedAdvertisements: (
                    profile.publishedAdvertisements || []
                ).filter((item) => String(item.id) !== ad.id),
            };
        });

        localStorage.setItem(
            VENDORS_STORAGE_KEY,
            JSON.stringify(updatedVendors),
        );

        removeFromProfile("oneservice_vendor");
        removeFromProfile("oneservice_user");

        window.dispatchEvent(new Event("oneservice-city-ads-change"));
        window.dispatchEvent(new Event("oneservice-vendor-change"));
        window.dispatchEvent(new Event("oneservice-vendors-change"));

        setActionMessage("Advertisement deleted.");
    };

    const pendingCount = advertisements.filter(
        (ad) => ad.status === "Pending",
    ).length;

    return (
        <main className="ads-page">
            {/* PAGE HEADER */}
            <header className="ads-page-header">
                <div className="ads-heading">
                    <div className="ads-heading-icon">
                        <Megaphone size={22} />
                    </div>

                    <div>
                        <span className="ads-eyebrow">
                            ADMINISTRATION / MARKETING
                        </span>
                        <h1>Advertisements</h1>
                        <p>
                            Manage business promotions, review submissions
                            and monitor campaign performance.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="ads-refresh-button"
                    onClick={loadAdvertisements}
                    disabled={loading}
                >
                    <RefreshCw
                        size={16}
                        className={loading ? "ads-spinning" : ""}
                    />
                    Refresh data
                </button>
            </header>

            {actionMessage && (
                <div className="ads-feedback" role="status">
                    <CheckCircle2 size={16} />
                    <span>{actionMessage}</span>
                    <button
                        type="button"
                        aria-label="Dismiss message"
                        onClick={() => setActionMessage("")}
                    >
                        ×
                    </button>
                </div>
            )}

            {/* OVERVIEW */}
            <section className="ads-overview-section">
                <div className="ads-section-heading">
                    <div>
                        <h2>Overview</h2>
                        <p>Quick summary of your advertising activity.</p>
                    </div>
                    {pendingCount > 0 && (
                        <span className="ads-pending-reminder">
                            <Clock3 size={14} />
                            {pendingCount} awaiting review
                        </span>
                    )}
                </div>

                <div className="ads-overview-grid">
                    <article className="ads-overview-card">
                        <div className="ads-card-top">
                            <span className="ads-card-label">
                                Total advertisements
                            </span>
                            <span className="ads-card-icon blue">
                                <Megaphone size={19} />
                            </span>
                        </div>
                        <strong>{formatNumber(stats.total)}</strong>
                        <small>All submitted campaigns</small>
                    </article>

                    <article className="ads-overview-card">
                        <div className="ads-card-top">
                            <span className="ads-card-label">
                                Pending approval
                            </span>
                            <span className="ads-card-icon amber">
                                <Clock3 size={19} />
                            </span>
                        </div>
                        <strong>{formatNumber(stats.pending)}</strong>
                        <small>Waiting for admin review</small>
                    </article>

                    <article className="ads-overview-card">
                        <div className="ads-card-top">
                            <span className="ads-card-label">
                                Active advertisements
                            </span>
                            <span className="ads-card-icon green">
                                <CheckCircle2 size={19} />
                            </span>
                        </div>
                        <strong>{formatNumber(stats.active)}</strong>
                        <small>Currently approved</small>
                    </article>

                    <article className="ads-overview-card">
                        <div className="ads-card-top">
                            <span className="ads-card-label">
                                Completed campaigns
                            </span>
                            <span className="ads-card-icon purple">
                                <CalendarDays size={19} />
                            </span>
                        </div>
                        <strong>{formatNumber(stats.completed)}</strong>
                        <small>Campaigns marked completed</small>
                    </article>
                </div>
            </section>

            {/* PERFORMANCE */}
            <section className="ads-performance-section">
                <div className="ads-section-heading">
                    <div>
                        <h2>Campaign performance</h2>
                        <p>
                            Engagement and revenue totals from recorded data.
                        </p>
                    </div>
                    <span className="ads-data-note">
                        <BarChart3 size={14} />
                        Recorded metrics
                    </span>
                </div>

                <div className="ads-performance-grid">
                    <article className="ads-performance-card">
                        <span className="ads-performance-icon">
                            <Eye size={17} />
                        </span>
                        <div>
                            <small>Total views</small>
                            <strong>{formatNumber(stats.views)}</strong>
                        </div>
                    </article>

                    <article className="ads-performance-card">
                        <span className="ads-performance-icon">
                            <BarChart3 size={17} />
                        </span>
                        <div>
                            <small>Impressions</small>
                            <strong>{formatNumber(stats.impressions)}</strong>
                        </div>
                    </article>

                    <article className="ads-performance-card">
                        <span className="ads-performance-icon">
                            <MousePointerClick size={17} />
                        </span>
                        <div>
                            <small>Total clicks</small>
                            <strong>{formatNumber(stats.clicks)}</strong>
                        </div>
                    </article>

                    <article className="ads-performance-card">
                        <span className="ads-performance-icon">
                            <ArrowUpRight size={17} />
                        </span>
                        <div>
                            <small>Click-through rate</small>
                            <strong>{ctr.toFixed(2)}%</strong>
                        </div>
                    </article>

                    <article className="ads-performance-card">
                        <span className="ads-performance-icon">
                            <IndianRupee size={17} />
                        </span>
                        <div>
                            <small>Revenue</small>
                            <strong>{formatCurrency(stats.revenue)}</strong>
                        </div>
                    </article>
                </div>
            </section>

            {/* ADVERTISEMENT MANAGEMENT */}
            <section className="ads-management-section">
                <div className="ads-management-header">
                    <div>
                        <span className="ads-eyebrow">CAMPAIGN CONTROL</span>
                        <h2>Advertisement management</h2>
                        <p>
                            Review vendor submissions and manage their
                            publication status.
                        </p>
                    </div>

                    <span className="ads-total-count">
                        {filteredAdvertisements.length}{" "}
                        {filteredAdvertisements.length === 1 ? "result" : "results"}
                    </span>
                </div>

                {/* FILTER BAR */}
                <div className="ads-filter-bar">
                    <div className="ads-search-field">
                        <Search size={17} />
                        <input
                            type="search"
                            placeholder="Search by ad title, business or category..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>

                    <label className="ads-status-filter">
                        <Filter size={15} />
                        <select
                            value={statusFilter}
                            onChange={(event) =>
                                setStatusFilter(event.target.value)
                            }
                            aria-label="Filter advertisements by status"
                        >
                            {STATUS_FILTERS.map((item) => (
                                <option key={item} value={item}>
                                    {item === "All" ? "All statuses" : item}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                {/* TABLE */}
                {loading ? (
                    <div className="ads-state">
                        <span className="ads-loader" />
                        <h3>Loading advertisements</h3>
                        <p>Preparing your campaign information.</p>
                    </div>
                ) : advertisements.length === 0 ? (
                    <div className="ads-state">
                        <span className="ads-state-icon">
                            <Megaphone size={26} />
                        </span>
                        <h3>No advertisements yet</h3>
                        <p>
                            Vendor submissions will appear here when they
                            are saved in this browser.
                        </p>
                    </div>
                ) : filteredAdvertisements.length === 0 ? (
                    <div className="ads-state">
                        <span className="ads-state-icon">
                            <Search size={25} />
                        </span>
                        <h3>No matching advertisements</h3>
                        <p>
                            Try another search term or change the status filter.
                        </p>
                        <button
                            type="button"
                            className="ads-clear-filter"
                            onClick={() => {
                                setSearch("");
                                setStatusFilter("All");
                            }}
                        >
                            Clear filters
                        </button>
                    </div>
                ) : (
                    <div className="ads-table-scroll">
                        <table className="ads-table">
                            <thead>
                                <tr>
                                    <th>Advertisement</th>
                                    <th>Business</th>
                                    <th>Category</th>
                                    <th>Submitted</th>
                                    <th>Status</th>
                                    <th>Performance</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredAdvertisements.map((ad) => {
                                    const adCtr =
                                        ad.impressions > 0
                                            ? (ad.clicks / ad.impressions) * 100
                                            : 0;

                                    return (
                                        <tr key={ad.id}>
                                            <td>
                                                <div className="ads-ad-cell">
                                                    <div className="ads-ad-image">
                                                        {ad.image ? (
                                                            <img
                                                                src={ad.image}
                                                                alt={ad.title}
                                                            />
                                                        ) : (
                                                            <ImageIcon size={20} />
                                                        )}
                                                    </div>

                                                    <div className="ads-ad-info">
                                                        <strong>{ad.title}</strong>
                                                        <span>
                                                            {ad.description ||
                                                                "No description provided"}
                                                        </span>

                                                        {ad.destinationUrl && (
                                                            <a
                                                                href={ad.destinationUrl}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="ads-preview-link"
                                                            >
                                                                Preview ad
                                                                <ExternalLink size={11} />
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td>
                                                <div className="ads-business-cell">
                                                    <Building2 size={15} />
                                                    <span>{ad.vendorName}</span>
                                                </div>
                                            </td>

                                            <td>
                                                <span className="ads-category">
                                                    {ad.category || "General"}
                                                </span>
                                            </td>

                                            <td>
                                                <span className="ads-date">
                                                    {formatDate(ad.submittedAt)}
                                                </span>
                                            </td>

                                            <td>
                                                <span
                                                    className={`ads-status-badge ${getStatusClass(
                                                        ad.status,
                                                    )}`}
                                                >
                                                    <i />
                                                    {ad.status}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="ads-row-performance">
                                                    <span>
                                                        <Eye size={13} />
                                                        {formatNumber(ad.views)} views
                                                    </span>
                                                    <span>
                                                        <MousePointerClick size={13} />
                                                        {formatNumber(ad.clicks)} clicks
                                                    </span>
                                                    <small>{adCtr.toFixed(2)}% CTR</small>
                                                </div>
                                            </td>

                                            <td>
                                                <div className="ads-row-actions">
                                                    {ad.status === "Pending" && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="ads-action approve"
                                                                title="Approve advertisement"
                                                                aria-label={`Approve ${ad.title}`}
                                                                onClick={() =>
                                                                    updateAdvertisement(
                                                                        ad.id,
                                                                        "Active",
                                                                    )
                                                                }
                                                            >
                                                                <CheckCircle2 size={16} />
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="ads-action reject"
                                                                title="Reject advertisement"
                                                                aria-label={`Reject ${ad.title}`}
                                                                onClick={() =>
                                                                    updateAdvertisement(
                                                                        ad.id,
                                                                        "Rejected",
                                                                    )
                                                                }
                                                            >
                                                                <XCircle size={16} />
                                                            </button>
                                                        </>
                                                    )}

                                                    {ad.status === "Active" && (
                                                        <button
                                                            type="button"
                                                            className="ads-action pause"
                                                            title="Pause advertisement"
                                                            aria-label={`Pause ${ad.title}`}
                                                            onClick={() =>
                                                                updateAdvertisement(
                                                                    ad.id,
                                                                    "Paused",
                                                                )
                                                            }
                                                        >
                                                            <Pause size={16} />
                                                        </button>
                                                    )}

                                                    {ad.status === "Paused" && (
                                                        <button
                                                            type="button"
                                                            className="ads-action approve"
                                                            title="Resume advertisement"
                                                            aria-label={`Resume ${ad.title}`}
                                                            onClick={() =>
                                                                updateAdvertisement(
                                                                    ad.id,
                                                                    "Active",
                                                                )
                                                            }
                                                        >
                                                            <Play size={16} />
                                                        </button>
                                                    )}

                                                    {(ad.status === "Active" ||
                                                        ad.status === "Paused") && (
                                                        <button
                                                            type="button"
                                                            className="ads-action complete"
                                                            title="Mark campaign completed"
                                                            aria-label={`Complete ${ad.title}`}
                                                            onClick={() =>
                                                                updateAdvertisement(
                                                                    ad.id,
                                                                    "Completed",
                                                                )
                                                            }
                                                        >
                                                            <CheckCircle2 size={16} />
                                                        </button>
                                                    )}

                                                    <button
                                                        type="button"
                                                        className="ads-action delete"
                                                        title="Delete advertisement"
                                                        aria-label={`Delete ${ad.title}`}
                                                        onClick={() =>
                                                            deleteAdvertisement(ad)
                                                        }
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="ads-management-footer">
                    <span>
                        Showing {filteredAdvertisements.length} of{" "}
                        {advertisements.length} advertisements
                    </span>
                    <span>
                        <CheckCircle2 size={13} />
                        Changes are saved in this browser
                    </span>
                </div>
            </section>

            {/* INFORMATION NOTE */}
            <div className="ads-info-note">
                <AlertCircle size={17} />
                <p>
                    Views, impressions, clicks and revenue are displayed
                    from recorded values only. They will remain zero until
                    tracking and payment systems supply actual data.
                </p>
            </div>
        </main>
    );
}
