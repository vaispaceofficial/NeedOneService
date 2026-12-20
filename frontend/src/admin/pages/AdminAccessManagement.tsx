
import { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  UserPlus,
  RefreshCw,
  Save,
  LockKeyhole,
  Eye,
  Pencil,
  UserCheck,
  UserX,
} from "lucide-react";

import "./AdminAccessManagement.css";

const API_ROOT = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_BASE = API_ROOT.endsWith("/api")
  ? API_ROOT
  : `${API_ROOT}/api`;

const API_URL = `${API_BASE}/admin/management`;

interface Permission {
  moduleKey: string;
  canView: boolean;
  canManage: boolean;
}

interface AdminMember {
  id: number;
  admin_id: string;
  full_name: string;
  status: "active" | "disabled";
  created_at: string;
  permissions: Permission[];
}

interface ModuleInfo {
  key: string;
  label: string;
  description: string;
}

const MODULES: ModuleInfo[] = [
  { key: "dashboard", label: "Dashboard", description: "Dashboard statistics and overview" },
  { key: "professionals", label: "Professionals", description: "Professional service management" },
  { key: "users", label: "Users", description: "Registered user management" },
  { key: "marketplace", label: "Marketplace", description: "Marketplace products and sellers" },
  { key: "city_listings", label: "City Listings", description: "Business and city listing management" },
  { key: "students", label: "Students", description: "Students and internship management" },
  { key: "advertisements", label: "Advertisements", description: "Advertisement management" },
  { key: "subscriptions", label: "Subscription & Fees", description: "Plans, subscriptions and fees" },
  { key: "compliance", label: "Legal & Compliance", description: "Legal documents and compliance records" },
  { key: "queries_support", label: "Queries & Support", description: "Customer queries and support" },
  { key: "settings", label: "Settings", description: "Administrative settings" },
];

const emptyPermissions = (): Permission[] =>
  MODULES.map((module) => ({
    moduleKey: module.key,
    canView: false,
    canManage: false,
  }));

export default function AdminAccessManagement() {
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [selectedAdmin, setSelectedAdmin] = useState<number | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>(emptyPermissions());

  const [adminId, setAdminId] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const loadAdmins = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(API_URL, {
        credentials: "include",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load admin members.");
      }

      const members = result.admins as AdminMember[];
      setAdmins(members);

      if (selectedAdmin !== null) {
        const updated = members.find((item) => item.id === selectedAdmin);

        if (updated) {
          setPermissions(
            MODULES.map((module) => {
              const saved = updated.permissions?.find(
                (permission) => permission.moduleKey === module.key
              );

              return {
                moduleKey: module.key,
                canView: saved?.canView ?? false,
                canManage: saved?.canManage ?? false,
              };
            })
          );
        } else {
          setSelectedAdmin(null);
          setPermissions(emptyPermissions());
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load admin members."
      );
    } finally {
      setLoading(false);
    }
  }, [selectedAdmin]);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins, refreshKey]);

  const selectAdmin = (admin: AdminMember) => {
    setSelectedAdmin(admin.id);
    setMessage("");
    setError("");

    setPermissions(
      MODULES.map((module) => {
        const saved = admin.permissions?.find(
          (permission) => permission.moduleKey === module.key
        );

        return {
          moduleKey: module.key,
          canView: saved?.canView ?? false,
          canManage: saved?.canManage ?? false,
        };
      })
    );
  };

  const updatePermission = (
    moduleKey: string,
    field: "canView" | "canManage",
    value: boolean
  ) => {
    setPermissions((current) =>
      current.map((permission) => {
        if (permission.moduleKey !== moduleKey) return permission;

        if (field === "canView") {
          return {
            ...permission,
            canView: value,
            canManage: value ? permission.canManage : false,
          };
        }

        return {
          ...permission,
          canManage: value,
          canView: value ? true : permission.canView,
        };
      })
    );
  };

  const createAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setCreating(true);
      setError("");
      setMessage("");

      const response = await fetch(API_URL, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId: adminId.trim(),
          fullName: fullName.trim(),
          password,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to create admin member.");
      }

      setMessage(result.message);
      setAdminId("");
      setFullName("");
      setPassword("");
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create admin member."
      );
    } finally {
      setCreating(false);
    }
  };

  const savePermissions = async () => {
    if (selectedAdmin === null) return;

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/${selectedAdmin}/permissions`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ permissions }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save permissions.");
      }

      setMessage(result.message);
      setSelectedAdmin(null);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save permissions."
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (admin: AdminMember) => {
    const nextStatus = admin.status === "active" ? "disabled" : "active";

    if (
      !window.confirm(
        `Are you sure you want to ${nextStatus === "disabled" ? "disable" : "enable"} ${admin.full_name}?`
      )
    ) {
      return;
    }

    try {
      setError("");
      setMessage("");

      const response = await fetch(`${API_URL}/${admin.id}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update admin status.");
      }

      setMessage(result.message);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update admin status."
      );
    }
  };

  const selectedMember = admins.find((admin) => admin.id === selectedAdmin);

  return (
    <div className="admin-access-page">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-eyebrow">SUPER ADMINISTRATION</div>
          <h1>Admin Panel Access</h1>
          <p>Create admin accounts and control individual page permissions.</p>
        </div>

        <button
          className="access-refresh-button"
          onClick={() => setRefreshKey((current) => current + 1)}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {message && <div className="access-alert success">{message}</div>}
      {error && <div className="access-alert error">{error}</div>}

      <section className="access-create-card">
        <div className="access-section-heading">
          <div className="access-heading-icon">
            <UserPlus size={19} />
          </div>
          <div>
            <h2>Create Admin Member</h2>
            <p>New accounts are created without any page permissions.</p>
          </div>
        </div>

        <form className="access-create-form" onSubmit={createAdmin}>
          <label>
            Admin ID
            <input
              value={adminId}
              onChange={(event) => setAdminId(event.target.value)}
              placeholder="Enter unique admin ID"
              maxLength={100}
              required
            />
          </label>

          <label>
            Full Name
            <input
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Enter full name"
              maxLength={150}
              required
            />
          </label>

          <label>
            Temporary Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimum 12 characters"
              minLength={12}
              maxLength={128}
              required
            />
          </label>

          <button type="submit" disabled={creating}>
            <UserPlus size={16} />
            {creating ? "Creating..." : "Create Admin"}
          </button>
        </form>
      </section>

      <section className="access-members-card">
        <div className="access-section-heading">
          <div className="access-heading-icon">
            <ShieldCheck size={19} />
          </div>
          <div>
            <h2>Admin Members</h2>
            <p>Manage admin accounts and their access status.</p>
          </div>
        </div>

        {loading ? (
          <div className="access-empty-state">Loading admin members...</div>
        ) : admins.length === 0 ? (
          <div className="access-empty-state">
            No admin members have been created yet.
          </div>
        ) : (
          <div className="access-table-wrapper">
            <table className="access-table">
              <thead>
                <tr>
                  <th>Admin Member</th>
                  <th>Admin ID</th>
                  <th>Status</th>
                  <th>Permissions</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((admin) => {
                  const granted = admin.permissions?.filter(
                    (permission) => permission.canView || permission.canManage
                  ).length ?? 0;

                  return (
                    <tr key={admin.id}>
                      <td>
                        <strong>{admin.full_name}</strong>
                      </td>
                      <td>{admin.admin_id}</td>
                      <td>
                        <span className={`access-status ${admin.status}`}>
                          {admin.status}
                        </span>
                      </td>
                      <td>{granted} / {MODULES.length} modules</td>
                      <td>
                        <div className="access-row-actions">
                          <button
                            className="access-edit-button"
                            onClick={() => selectAdmin(admin)}
                          >
                            <Pencil size={14} />
                            Permissions
                          </button>

                          <button
                            className="access-status-button"
                            onClick={() => toggleStatus(admin)}
                            title={
                              admin.status === "active"
                                ? "Disable account"
                                : "Enable account"
                            }
                          >
                            {admin.status === "active" ? (
                              <UserX size={15} />
                            ) : (
                              <UserCheck size={15} />
                            )}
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
      </section>

      {selectedMember && (
        <section className="access-permissions-card">
          <div className="access-section-heading">
            <div className="access-heading-icon">
              <LockKeyhole size={19} />
            </div>
            <div>
              <h2>Page Permissions</h2>
              <p>
                Configure access for {selectedMember.full_name} (
                {selectedMember.admin_id}).
              </p>
            </div>
          </div>

          <div className="access-permission-note">
            <ShieldCheck size={17} />
            View allows page access. Manage allows permitted editing and
            administrative actions.
          </div>

          <div className="access-permission-list">
            {MODULES.map((module) => {
              const permission = permissions.find(
                (item) => item.moduleKey === module.key
              );

              if (!permission) return null;

              return (
                <div className="access-permission-row" key={module.key}>
                  <div className="access-module-info">
                    <strong>{module.label}</strong>
                    <span>{module.description}</span>
                  </div>

                  <label className="access-check-label">
                    <input
                      type="checkbox"
                      checked={permission.canView}
                      onChange={(event) =>
                        updatePermission(
                          module.key,
                          "canView",
                          event.target.checked
                        )
                      }
                    />
                    <Eye size={15} />
                    View
                  </label>

                  <label className="access-check-label">
                    <input
                      type="checkbox"
                      checked={permission.canManage}
                      disabled={!permission.canView}
                      onChange={(event) =>
                        updatePermission(
                          module.key,
                          "canManage",
                          event.target.checked
                        )
                      }
                    />
                    <Pencil size={15} />
                    Manage
                  </label>
                </div>
              );
            })}
          </div>

          <div className="access-permission-footer">
            <button
              className="access-cancel-button"
              onClick={() => {
                setSelectedAdmin(null);
                setPermissions(emptyPermissions());
                setMessage("");
                setError("");
              }}
            >
              Cancel
            </button>

            <button
              className="access-save-button"
              onClick={savePermissions}
              disabled={saving}
            >
              <Save size={16} />
              {saving ? "Saving..." : "Save Permissions"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
