
import type { Request, Response, NextFunction } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";

export const VENDOR_COOKIE_NAME = "nos_vendor_token";

export interface VendorSession {
    id: string;
    role: "vendor";
}

declare global {
    namespace Express {
        interface Request {
            vendor?: VendorSession;
        }
    }
}

interface VendorTokenPayload extends JwtPayload {
    sub: string;
    role: "vendor";
}

export function getVendorJwtSecret(): string {
    const secret = process.env.VENDOR_JWT_SECRET;

    if (!secret || secret.length < 64) {
        throw new Error(
            "VENDOR_JWT_SECRET must be configured with at least 64 characters."
        );
    }

    return secret;
}

export function createVendorToken(vendorId: number | string): string {
    return jwt.sign(
        { role: "vendor" },
        getVendorJwtSecret(),
        {
            algorithm: "HS256",
            subject: String(vendorId),
            issuer: "needoneservice-api",
            audience: "needoneservice-vendor",
            expiresIn: "7d",
        }
    );
}

export function setVendorCookie(res: Response, token: string): void {
    res.cookie(VENDOR_COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
}

export function clearVendorCookie(res: Response): void {
    res.clearCookie(VENDOR_COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
    });
}

export function vendorAuth(
    req: Request,
    res: Response,
    next: NextFunction
): void {
    try {
        const token = req.cookies?.[VENDOR_COOKIE_NAME];

        if (!token) {
            res.status(401).json({
                success: false,
                message: "Vendor authentication required.",
            });
            return;
        }

        const decoded = jwt.verify(
            token,
            getVendorJwtSecret(),
            {
                algorithms: ["HS256"],
                issuer: "needoneservice-api",
                audience: "needoneservice-vendor",
            }
        );

        if (typeof decoded === "string") {
            res.status(401).json({
                success: false,
                message: "Invalid vendor session.",
            });
            return;
        }

        const payload = decoded as VendorTokenPayload;
        const vendorId = Number(payload.sub);

        if (
            payload.role !== "vendor" ||
            !Number.isSafeInteger(vendorId) ||
            vendorId <= 0
        ) {
            res.status(401).json({
                success: false,
                message: "Invalid vendor session.",
            });
            return;
        }

        req.vendor = {
            id: String(vendorId),
            role: "vendor",
        };

        next();
    } catch (error) {
        if (
            error instanceof jwt.JsonWebTokenError ||
            error instanceof jwt.TokenExpiredError
        ) {
            res.status(401).json({
                success: false,
                message: "Vendor session expired or invalid. Please log in again.",
            });
            return;
        }

        console.error("Vendor authentication error:", error);

        res.status(500).json({
            success: false,
            message: "Vendor authentication failed.",
        });
    }
}
