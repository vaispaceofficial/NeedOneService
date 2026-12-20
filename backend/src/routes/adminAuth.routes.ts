import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { pool } from "../config/database.js";

import {
  ADMIN_COOKIE_NAME,
  getAdminJwtSecret,
  adminAuth,
} from "../middleware/adminAuth.js";

import { ADMIN_MODULES } from "../middleware/adminPermission.js";

const router = Router();

const TOKEN_EXPIRY = "8h";
const COOKIE_MAX_AGE = 8 * 60 * 60 * 1000;

const JWT_ISSUER = "needoneservice-api";
const JWT_AUDIENCE = "needoneservice-admin";

const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: COOKIE_MAX_AGE,
  path: "/",
});

const preventCaching = (res: Response) => {
  res.set({
    "Cache-Control": "no-store, no-cache, must-revalidate, private",
    Pragma: "no-cache",
    Expires: "0",
  });
};

const createAdminToken = (
  adminId: string,
  accountType: "super_admin" | "admin"
) => {
  return jwt.sign(
    {
      role: "admin",
      accountType,
    },
    getAdminJwtSecret(),
    {
      subject: adminId,
      expiresIn: TOKEN_EXPIRY,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithm: "HS256",
    }
  );
};

// ================================================
// ADMIN LOGIN
// POST /api/admin/auth/login
// ================================================

router.post("/login", async (req: Request, res: Response) => {
  preventCaching(res);

  try {
    const adminId = String(req.body?.adminId || "").trim();
    const password = String(req.body?.password || "");

    if (!adminId || !password) {
      res.status(400).json({
        success: false,
        message: "Admin ID and password are required.",
      });
      return;
    }

    getAdminJwtSecret();

    const configuredAdminId = process.env.ADMIN_ID;
    const superAdminPasswordHash = process.env.ADMIN_PASSWORD_HASH;

    // ENVIRONMENT-BASED SUPER ADMIN

    if (configuredAdminId && adminId === configuredAdminId) {
      if (!superAdminPasswordHash) {
        res.status(503).json({
          success: false,
          message: "Super Admin authentication is not configured.",
        });
        return;
      }

      const validPassword = await bcrypt.compare(
        password,
        superAdminPasswordHash
      );

      if (!validPassword) {
        res.status(401).json({
          success: false,
          message: "Invalid admin ID or password.",
        });
        return;
      }

      const token = createAdminToken(adminId, "super_admin");

      res.cookie(
        ADMIN_COOKIE_NAME,
        token,
        getCookieOptions()
      );

      res.json({
        success: true,
        message: "Super Admin login successful.",
        admin: {
          adminId,
          role: "super_admin",
          fullName: "Super Admin",
        },
      });

      return;
    }

    // DATABASE-BASED ADMIN MEMBER

    const result = await pool.query(
      `SELECT
          id,
          admin_id,
          full_name,
          password_hash,
          role,
          status
       FROM public.admin_accounts
       WHERE admin_id = $1
       LIMIT 1`,
      [adminId]
    );

    if (result.rows.length === 0) {
      res.status(401).json({
        success: false,
        message: "Invalid admin ID or password.",
      });
      return;
    }

    const account = result.rows[0];

    if (account.status !== "active" || account.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "This admin account is disabled.",
      });
      return;
    }

    const validPassword = await bcrypt.compare(
      password,
      account.password_hash
    );

    if (!validPassword) {
      res.status(401).json({
        success: false,
        message: "Invalid admin ID or password.",
      });
      return;
    }

    const token = createAdminToken(adminId, "admin");

    res.cookie(
      ADMIN_COOKIE_NAME,
      token,
      getCookieOptions()
    );

    res.json({
      success: true,
      message: "Admin login successful.",
      admin: {
        adminId: account.admin_id,
        fullName: account.full_name,
        role: "admin",
      },
    });
  } catch (error) {
    console.error("Admin login error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to complete admin login.",
    });
  }
});

// ================================================
// ADMIN LOGOUT
// POST /api/admin/auth/logout
// ================================================

router.post("/logout", (_req: Request, res: Response) => {
  preventCaching(res);

  res.clearCookie(
    ADMIN_COOKIE_NAME,
    getCookieOptions()
  );

  res.json({
    success: true,
    message: "Admin logged out successfully.",
  });
});

// ================================================
// CHECK ADMIN SESSION AND PERMISSIONS
// GET /api/admin/auth/me
// ================================================

router.get("/me", adminAuth, async (req: Request, res: Response) => {
  preventCaching(res);

  try {
    if (!req.admin) {
      res.status(401).json({
        success: false,
        authenticated: false,
        message: "Admin session not found.",
      });
      return;
    }

    let fullName = "Super Admin";

    let permissions: {
      moduleKey: string;
      canView: boolean;
      canManage: boolean;
    }[] = [];

    // SUPER ADMIN: FULL ACCESS

    if (req.admin.role === "super_admin") {
      permissions = ADMIN_MODULES.map((moduleKey) => ({
        moduleKey,
        canView: true,
        canManage: true,
      }));
    }

    // ADMIN MEMBER: DATABASE-ASSIGNED ACCESS

    else if (req.admin.role === "admin") {
      const accountResult = await pool.query(
        `SELECT
            id,
            full_name
         FROM public.admin_accounts
         WHERE admin_id = $1
           AND status = 'active'
         LIMIT 1`,
        [req.admin.id]
      );

      if (accountResult.rows.length === 0) {
        res.status(403).json({
          success: false,
          authenticated: false,
          message: "Admin account is disabled or unavailable.",
        });
        return;
      }

      const account = accountResult.rows[0];

      fullName = account.full_name || "Admin";

      const permissionResult = await pool.query(
        `SELECT
            module_key,
            can_view,
            can_manage
         FROM public.admin_permissions
         WHERE admin_account_id = $1`,
        [account.id]
      );

      permissions = ADMIN_MODULES.map((moduleKey) => {
        const permission = permissionResult.rows.find(
          (row) => row.module_key === moduleKey
        );

        return {
          moduleKey,
          canView: permission?.can_view === true,
          canManage: permission?.can_manage === true,
        };
      });
    }

    res.json({
      success: true,
      authenticated: true,
      admin: {
        adminId: req.admin.id,
        fullName,
        role: req.admin.role,
        permissions,
      },
    });
  } catch (error) {
    console.error("Admin session verification error:", error);

    res.status(500).json({
      success: false,
      authenticated: false,
      message: "Could not verify admin session.",
    });
  }
});

export default router;