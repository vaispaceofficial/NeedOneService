import { useCallback, useEffect, useState } from "react";
import {
  Users,
  Store,
  Wrench,
  FileText,
  ArrowUpRight,
  UserPlus,
  RefreshCw,
  BriefcaseBusiness,
  ShoppingBag,
  Building2,
  GraduationCap,
  Megaphone,
  CreditCard,
  ShieldCheck,
  Headset,
  Settings,
  LayoutDashboard,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import "./AdminDashboard.css";

const API_ROOT = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_BASE = API_ROOT.endsWith("/api")
  ? API_ROOT
  : `${API_ROOT}/api`;

const DASHBOARD_API_URL = `${API_BASE}/admin/dashboard/stats`;
const ADMIN_AUTH_URL = `${API_BASE}/admin/auth/me`;

interface CountStats {
  total: string;
  pending: string;
  approved?: string;
  rejected: string;
  suspended?: string;
  reviewed?: string;
  published?: string;
  draft?: string;
  closed?: string;
}

interface RecentRegistration {
  id: string;
  name: string;
  category: string;
  status: string;
  location: string | null;
  registered_at: string | null;
}

interface DashboardData {
  success: boolean;
  generatedAt: string;
  stats: {
    students: CountStats;
    vendors: CountStats;
    internships: CountStats;
    internshipApplications: CountStats;
    compliance: CountStats;
  };
  recentRegistrations: RecentRegistration[];
}

interface ManagementModule {
  title: string;
  description: string;
  path: string;
  icon: typeof Users;
  color: string;
}

const numberFormat = new Intl.NumberFormat("en-IN");

const formatNumber = (value: string | number | undefined) =>
  numberFormat.format(Number(value || 0));

const formatDate = (value: string | null) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatusClass = (status: string) => {
  const normalized = status.toLowerCase();

  if (
    normalized === "approved" ||
    normalized === "verified" ||
    normalized === "published"
  ) {
    return "verified";
  }

  if (normalized.includes("pending")) {
    return "pending";
  }

  if (normalized === "rejected") {
    return "rejected";
  }

  if (normalized === "suspended") {
    return "suspended";
  }

  return "pending";
};

const managementModules: ManagementModule[] = [
  {
    title: "Professionals",
    description: "Manage service professionals",
    path: "/admin/book-services",
    icon: Wrench,
    color: "professionals",
  },
  {
    title: "Users",
    description: "Manage platform users",
    path: "/admin/users",
    icon: Users,
    color: "users",
  },
  {
    title: "Marketplace",
    description: "Manage products and sellers",
    path: "/admin/products",
    icon: ShoppingBag,
    color: "marketplace",
  },
  {
    title: "City Listings",
    description: "Manage business listings",
    path: "/admin/businesses",
    icon: Building2,
    color: "city-listings",
  },
  {
    title: "Students",
    description: "Manage student registrations",
    path: "/admin/students",
    icon: GraduationCap,
    color: "students",
  },
  {
    title: "Advertisements",
    description: "Manage platform advertisements",
    path: "/admin/advertisements",
    icon: Megaphone,
    color: "advertisements",
  },
  {
    title: "Subscription & Fees",
    description: "Manage plans and payments",
    path: "/admin/subscriptions",
    icon: CreditCard,
    color: "subscriptions",
  },
  {
    title: "Legal & Compliance",
    description: "Manage policies and compliance",
    path: "/admin/compliance",
    icon: ShieldCheck,
    color: "compliance",
  },
  {
    title: "Queries & Support",
    description: "Handle customer support queries",
    path: "/admin/queries-support",
    icon: Headset,
    color: "support",
  },
  {
    title: "Settings",
    description: "Manage platform settings",
    path: "/admin/settings",
    icon: Settings,
    color: "settings",
  },
];

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const loadDashboard = useCallback(async (signal: AbortSignal) => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(DASHBOARD_API_URL, {
        method: "GET",
        credentials: "include",
        signal,
        headers: {
          Accept: "application/json",
        },
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load dashboard statistics."
        );
      }

      setDashboard(result as DashboardData);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load dashboard statistics."
      );
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    loadDashboard(controller.signal);

    return () => controller.abort();
  }, [loadDashboard, refreshKey]);

  // Check the logged-in admin role before showing Admin Panel Access.
  useEffect(() => {
    const controller = new AbortController();

    const checkAdminRole = async () => {
      try {
        const response = await fetch(ADMIN_AUTH_URL, {
          method: "GET",
          credentials: "include",
          signal: controller.signal,
          headers: {
            Accept: "application/json",
          },
        });

        if (!response.ok) {
          setIsSuperAdmin(false);
          return;
        }

        const result = await response.json();

        const role = String(
          result?.role ??
            result?.admin?.role ??
            result?.data?.role ??
            ""
        )
          .trim()
          .toLowerCase()
          .replace(/[\s-]+/g, "_");

        setIsSuperAdmin(
          role === "super_admin" || role === "superadmin"
        );
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        setIsSuperAdmin(false);
      }
    };

    checkAdminRole();

    return () => controller.abort();
  }, []);

  const refreshDashboard = () => {
    setRefreshKey((current) => current + 1);
  };

  const students = dashboard?.stats.students;
  const vendors = dashboard?.stats.vendors;
  const internships = dashboard?.stats.internships;
  const applications = dashboard?.stats.internshipApplications;
  const compliance = dashboard?.stats.compliance;

  const kpis = [
    {
      title: "Registered Students",
      value: students?.total,
      subtitle: `${formatNumber(students?.pending)} Pending Review`,
      icon: Users,
      color: "blue",
      path: "/admin/students",
    },
    {
      title: "Registered Vendors",
      value: vendors?.total,
      subtitle: `${formatNumber(vendors?.approved)} Approved`,
      icon: Store,
      color: "purple",
      path: null,
    },
    {
      title: "Internships",
      value: internships?.total,
      subtitle: `${formatNumber(internships?.published)} Published`,
      icon: BriefcaseBusiness,
      color: "green",
      path: "/admin/internships",
    },
    {
      title: "Internship Applications",
      value: applications?.total,
      subtitle: `${formatNumber(applications?.pending)} Pending`,
      icon: UserPlus,
      color: "orange",
      path: "/admin/internships",
    },
    {
      title: "Compliance Records",
      value: compliance?.total,
      subtitle: `${formatNumber(compliance?.pending)} Pending Review`,
      icon: FileText,
      color: "teal",
      path: "/admin/compliance",
    },
  ];

  return (
    <div className="admin-dashboard">
      {/* PAGE HEADER */}
      <div className="admin-page-header">
        <div className="admin-page-heading">
          <div className="admin-page-eyebrow">
            OPERATIONS DASHBOARD
          </div>

          <h1>Dashboard Overview</h1>

          <p>
            Monitor registrations, manage operations and oversee
            your OneService platform from one place.
          </p>
        </div>

        <button
          className="admin-date-button"
          type="button"
          onClick={refreshDashboard}
          disabled={loading}
        >
          <RefreshCw
            size={16}
            className={loading ? "admin-refresh-icon spinning" : ""}
          />
          <span>{loading ? "Refreshing..." : "Refresh Data"}</span>
        </button>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="admin-dashboard-error" role="alert">
          <div>
            <strong>Dashboard data unavailable.</strong>
            <span>{error}</span>
          </div>

          <button type="button" onClick={refreshDashboard}>
            Try Again
          </button>
        </div>
      )}

      {/* KPI CARDS */}
      <section className="admin-kpi-grid">
        {kpis.map((item) => {
          const Icon = item.icon;

          return (
            <div
              className={`admin-kpi-card admin-kpi-${item.color}`}
              key={item.title}
            >
              <div className="admin-kpi-top">
                <div className="admin-kpi-icon">
                  <Icon size={19} />
                </div>

                {item.path && (
                  <button
                    type="button"
                    className="admin-kpi-link"
                    aria-label={`Open ${item.title}`}
                    onClick={() => navigate(item.path!)}
                  >
                    <ArrowUpRight size={16} />
                  </button>
                )}
              </div>

              <div className="admin-kpi-value">
                {loading
                  ? "..."
                  : error
                    ? "—"
                    : formatNumber(item.value)}
              </div>

              <div className="admin-kpi-title">
                {item.title}
              </div>

              <div className="admin-kpi-subtitle">
                {loading ? "Loading..." : item.subtitle}
              </div>
            </div>
          );
        })}
      </section>

      {/* MANAGEMENT WORKSPACE */}
      <section className="admin-management-section">
        <div className="admin-section-heading">
          <div>
            <div className="admin-section-eyebrow">
              CONTROL CENTER
            </div>

            <h2>Management Workspace</h2>

            <p>
              Access and manage all major OneService operations.
            </p>
          </div>

          <div className="admin-module-count">
            <LayoutDashboard size={15} />
            <span>10 Modules</span>
          </div>
        </div>

        <div className="admin-management-grid">
          {managementModules.map((module) => {
            const Icon = module.icon;

            return (
              <button
                type="button"
                key={module.title}
                className={`admin-management-card admin-module-${module.color}`}
                onClick={() => navigate(module.path)}
              >
                <div className="admin-management-card-top">
                  <div className="admin-management-icon">
                    <Icon size={21} strokeWidth={2.1} />
                  </div>

                  <span className="admin-management-arrow">
                    <ArrowUpRight size={17} />
                  </span>
                </div>

                <div className="admin-management-card-content">
                  <h3>{module.title}</h3>
                  <p>{module.description}</p>
                </div>

                <div className="admin-management-card-accent" />
              </button>
            );
          })}
        </div>
      </section>

      {/* SUPER ADMIN ACCESS */}
      {isSuperAdmin && (
        <section className="admin-access-section">
          <div className="admin-access-info">
            <div className="admin-access-icon">
              <ShieldCheck size={23} />
            </div>

            <div>
              <span className="admin-access-eyebrow">
                SUPER ADMIN ONLY
              </span>

              <h2>Admin Panel Access</h2>

              <p>
                Create admin accounts, assign module permissions
                and manage administrative access.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="admin-access-button"
            onClick={() => navigate("/admin/access")}
          >
            Manage Admin Access
            <ArrowUpRight size={17} />
          </button>
        </section>
      )}

      {/* RECENT REGISTRATIONS */}
      <section className="admin-table-card">
        <div className="admin-card-header">
          <div>
            <h2>Recent Partner Registrations</h2>

            <p>
              Latest registrations retrieved from PostgreSQL.
            </p>
          </div>

          <button
            type="button"
            className="admin-view-all"
            onClick={() => navigate("/admin/students")}
          >
            View Students
            <ArrowUpRight size={15} />
          </button>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>PARTNER NAME</th>
                <th>CATEGORY TYPE</th>
                <th>LOCATION</th>
                <th>STATUS</th>
                <th>REGISTERED</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="admin-table-message">
                    Loading registrations...
                  </td>
                </tr>
              )}

              {!loading && error && (
                <tr>
                  <td colSpan={6} className="admin-table-message">
                    Unable to retrieve registrations.
                  </td>
                </tr>
              )}

              {!loading &&
                !error &&
                dashboard?.recentRegistrations?.length === 0 && (
                  <tr>
                    <td colSpan={6} className="admin-table-message">
                      No registrations found.
                    </td>
                  </tr>
                )}

              {!loading &&
                !error &&
                dashboard?.recentRegistrations?.map((partner) => {
                  const canView = partner.category === "Student";

                  return (
                    <tr
                      key={`${partner.category}-${partner.id}`}
                    >
                      <td>
                        <div className="admin-partner-name">
                          <div className="admin-partner-avatar">
                            {partner.name?.charAt(0).toUpperCase() || "?"}
                          </div>

                          <strong>{partner.name}</strong>
                        </div>
                      </td>

                      <td>{partner.category}</td>

                      <td>{partner.location || "—"}</td>

                      <td>
                        <span
                          className={`admin-status ${getStatusClass(
                            partner.status
                          )}`}
                        >
                          {partner.status}
                        </span>
                      </td>

                      <td>{formatDate(partner.registered_at)}</td>

                      <td>
                        <button
                          type="button"
                          className="admin-action-button"
                          disabled={!canView}
                          onClick={() => {
                            if (canView) {
                              navigate("/admin/students");
                            }
                          }}
                          title={
                            canView
                              ? "View student registrations"
                              : "Vendor admin page is not connected yet"
                          }
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>

      {/* DATA TIMESTAMP */}
      {dashboard?.generatedAt && !loading && (
        <p className="admin-dashboard-updated">
          <span className="admin-live-dot" />
          Last updated:{" "}
          {new Date(dashboard.generatedAt).toLocaleString("en-IN")}
        </p>
      )}
    </div>
  );
}