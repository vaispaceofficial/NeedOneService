
import type { Request, Response, NextFunction } from "express";
import { pool } from "../config/database.js";

export type AdminPermissionAction = "view" | "manage";

export const ADMIN_MODULES = [
  "dashboard",
  "professionals",
  "users",
  "marketplace",
  "city_listings",
  "students",
  "advertisements",
  "subscriptions",
  "compliance",
  "queries_support",
  "settings",
] as const;

export type AdminModule = (typeof ADMIN_MODULES)[number];

export function requireSuperAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.admin) {
    res.status(401).json({
      success: false,
      message: "Admin authentication required.",
    });
    return;
  }

  if (req.admin.role !== "super_admin") {
    res.status(403).json({
      success: false,
      message: "Super Admin access required.",
    });
    return;
  }

  next();
}

export function requireAdminPermission(
  moduleKey: AdminModule,
  action: AdminPermissionAction = "view"
) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.admin) {
        res.status(401).json({
          success: false,
          message: "Admin authentication required.",
        });
        return;
      }

      // Super Admin has unrestricted access.
      if (req.admin.role === "super_admin") {
        next();
        return;
      }

      if (!req.admin.accountId) {
        res.status(403).json({
          success: false,
          message: "Admin account could not be verified.",
        });
        return;
      }

      const result = await pool.query(
        `SELECT can_view, can_manage
         FROM public.admin_permissions
         WHERE admin_account_id = $1
           AND module_key = $2
         LIMIT 1`,
        [req.admin.accountId, moduleKey]
      );

      if (result.rows.length === 0) {
        res.status(403).json({
          success: false,
          message: "You do not have access to this admin module.",
          module: moduleKey,
        });
        return;
      }

      const permission = result.rows[0];

      const allowed =
        action === "manage"
          ? permission.can_view === true &&
            permission.can_manage === true
          : permission.can_view === true;

      if (!allowed) {
        res.status(403).json({
          success: false,
          message:
            action === "manage"
              ? "You do not have permission to manage this module."
              : "You do not have permission to view this module.",
          module: moduleKey,
          action,
        });
        return;
      }

      next();
    } catch (error) {
      console.error("Admin permission check failed:", error);

      res.status(500).json({
        success: false,
        message: "Could not verify admin permissions.",
      });
    }
  };
}
