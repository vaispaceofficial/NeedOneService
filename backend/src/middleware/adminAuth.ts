
import type { Request, Response, NextFunction } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { pool } from "../config/database.js";

export const ADMIN_COOKIE_NAME = "nos_admin_token";

export type AdminRole = "super_admin" | "admin";

export interface AdminSession {
  id: string;
  role: AdminRole;
  accountId?: number;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AdminSession;
    }
  }
}

interface AdminTokenPayload extends JwtPayload {
  sub: string;
  role: "admin";
  accountType?: "super_admin" | "admin";
}

export function getAdminJwtSecret(): string {
  const secret = process.env.ADMIN_JWT_SECRET;

  if (!secret || secret.length < 64) {
    throw new Error(
      "ADMIN_JWT_SECRET is missing or too short. Configure a secure secret in .env."
    );
  }

  return secret;
}

export async function adminAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[ADMIN_COOKIE_NAME];

    if (!token || typeof token !== "string") {
      res.status(401).json({
        success: false,
        message: "Admin authentication required.",
      });
      return;
    }

    const decoded = jwt.verify(token, getAdminJwtSecret(), {
      algorithms: ["HS256"],
      issuer: "needoneservice-api",
      audience: "needoneservice-admin",
    });

    if (
      typeof decoded === "string" ||
      !decoded.sub ||
      decoded.role !== "admin"
    ) {
      res.status(401).json({
        success: false,
        message: "Invalid admin session.",
      });
      return;
    }

    const payload = decoded as AdminTokenPayload;
    const configuredAdminId = process.env.ADMIN_ID;

    // Existing environment-configured account is the Super Admin.
    if (
      configuredAdminId &&
      payload.sub === configuredAdminId &&
      (!payload.accountType || payload.accountType === "super_admin")
    ) {
      req.admin = {
        id: payload.sub,
        role: "super_admin",
      };

      next();
      return;
    }

    // All additional administrators must exist and be active.
    const result = await pool.query(
      `SELECT id, admin_id, role, status
       FROM public.admin_accounts
       WHERE admin_id = $1
       LIMIT 1`,
      [payload.sub]
    );

    if (result.rows.length === 0) {
      res.status(401).json({
        success: false,
        message: "Admin account no longer exists.",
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

    if (payload.accountType && payload.accountType !== "admin") {
      res.status(401).json({
        success: false,
        message: "Invalid admin account type.",
      });
      return;
    }

    req.admin = {
      id: account.admin_id,
      role: "admin",
      accountId: Number(account.id),
    };

    next();
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError
    ) {
      res.status(401).json({
        success: false,
        message: "Your admin session is invalid or has expired. Please sign in again.",
      });
      return;
    }

    console.error("Admin authentication error:", error);

    res.status(500).json({
      success: false,
      message: "Could not verify admin authentication.",
    });
  }
}
