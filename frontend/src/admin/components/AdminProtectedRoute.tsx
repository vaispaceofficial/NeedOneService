import { useEffect, useState } from "react";
import {
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { ArrowLeft, LockKeyhole, ShieldAlert } from "lucide-react";
import "./AdminAccessDenied.css";

const API_ROOT = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_URL = API_ROOT.endsWith("/api")
  ? API_ROOT
  : `${API_ROOT}/api`;

type AdminPermission = {
  moduleKey: string;
  canView: boolean;
  canManage: boolean;
};

type AdminSession = {
  adminId: string;
  fullName: string;
  role: "super_admin" | "admin";
  permissions: AdminPermission[];
};

type AdminMeResponse = {
  authenticated: boolean;
  admin?: AdminSession;
};

const getRequiredModule = (pathname: string): string | null => {
  if (pathname === "/admin" || pathname === "/admin/") {
    return "dashboard";
  }

  if (pathname === "/admin/access" || pathname.startsWith("/admin/access/")) {
    return "super_admin_only";
  }

  const routePermissions: Array<[string, string]> = [
    ["/admin/book-services", "professionals"],
    ["/admin/users", "users"],
    ["/admin/products", "marketplace"],
    ["/admin/businesses", "city_listings"],
    ["/admin/students", "students"],
    ["/admin/internships", "students"],
    ["/admin/advertisements", "advertisements"],
    ["/admin/subscriptions", "subscriptions"],
    ["/admin/compliance", "compliance"],
    ["/admin/queries-support", "queries_support"],
    ["/admin/settings", "settings"],
  ];

  const match = routePermissions.find(
    ([route]) =>
      pathname === route || pathname.startsWith(`${route}/`)
  );

  return match?.[1] ?? null;
};

export default function AdminProtectedRoute() {
  const location = useLocation();
  const navigate = useNavigate();

  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      try {
        const response = await fetch(`${API_URL}/admin/auth/me`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
        });

        const data = (await response.json()) as AdminMeResponse;

        if (!response.ok || data.authenticated !== true || !data.admin) {
          if (active) {
            setAuthenticated(false);
            setAdmin(null);
          }
          return;
        }

        if (active) {
          setAdmin(data.admin);
          setAuthenticated(true);
        }
      } catch (error) {
        console.error("Admin session verification failed:", error);

        if (active) {
          setAuthenticated(false);
          setAdmin(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    verifySession();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="admin-loading">
        Verifying admin access...
      </div>
    );
  }

  if (!authenticated || !admin) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location }}
      />
    );
  }

  const requiredModule = getRequiredModule(location.pathname);

  let hasAccess = false;

  if (requiredModule === "super_admin_only") {
    hasAccess = admin.role === "super_admin";
  } else if (requiredModule && admin.role === "super_admin") {
    hasAccess = true;
  } else if (requiredModule) {
    hasAccess =
      admin.permissions?.some(
        (permission) =>
          permission.moduleKey === requiredModule &&
          permission.canView === true
      ) ?? false;
  }

  if (!hasAccess) {
    return (
      <div className="admin-access-denied">
        <div className="access-denied-background">
          <span className="access-glow access-glow-one" />
          <span className="access-glow access-glow-two" />
        </div>

        <div className="access-denied-card">
          <div className="access-brand">
            <div className="access-brand-icon">
              <ShieldAlert size={23} />
            </div>
            <span>NEED ONE SERVICE</span>
          </div>

          <div className="access-illustration">
            <div className="access-illustration-ring">
              <div className="access-lock-icon">
                <LockKeyhole size={48} strokeWidth={1.7} />
              </div>
            </div>
            <span className="access-floating-dot access-dot-one" />
            <span className="access-floating-dot access-dot-two" />
            <span className="access-floating-dot access-dot-three" />
          </div>

          <div className="access-denied-content">
            <span className="access-status-label">
              <span className="access-status-dot" />
              RESTRICTED AREA
            </span>

            <h1>Access Restricted</h1>

            <p className="access-denied-description">
              You don't currently have permission to access this
              section of the admin panel.
            </p>

            <div className="access-info-box">
              <div className="access-info-icon">
                <LockKeyhole size={18} />
              </div>
              <p>
                Access to admin sections is managed by your
                Super Admin. Please contact them if you need
                permission to view this page.
              </p>
            </div>

            <button
              type="button"
              className="access-back-button"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft size={18} />
              Go Back
            </button>

            <p className="access-security-note">
              <ShieldAlert size={14} />
              This page is protected by OneService security.
            </p>
          </div>
        </div>

        <div className="access-footer">
          © {new Date().getFullYear()} Need One Service. All rights reserved.
        </div>
      </div>
    );
  }

  return <Outlet />;
}