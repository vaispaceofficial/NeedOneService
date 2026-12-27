
import type { Request, Response, NextFunction } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";

export const PROFESSIONAL_COOKIE_NAME = "nos_professional_token";

export interface ProfessionalSession {
    id: string;
    role: "professional";
}

declare global {
    namespace Express {
        interface Request {
            professional?: ProfessionalSession;
        }
    }
}

interface ProfessionalTokenPayload extends JwtPayload {
    sub: string;
    role: "professional";
}

export function getProfessionalJwtSecret(): string {
    const secret = process.env.PROFESSIONAL_JWT_SECRET;

    if (!secret || secret.length < 64) {
        throw new Error(
            "PROFESSIONAL_JWT_SECRET must be configured with at least 64 characters."
        );
    }

    return secret;
}

export function createProfessionalToken(
    professionalId: number | string
): string {
    return jwt.sign(
        { role: "professional" },
        getProfessionalJwtSecret(),
        {
            algorithm: "HS256",
            subject: String(professionalId),
            issuer: "needoneservice-api",
            audience: "needoneservice-professional",
            expiresIn: "7d",
        }
    );
}

export function setProfessionalCookie(
    res: Response,
    token: string
): void {
    res.cookie(PROFESSIONAL_COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
}

export function clearProfessionalCookie(res: Response): void {
    res.clearCookie(PROFESSIONAL_COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
    });
}

export function professionalAuth(
    req: Request,
    res: Response,
    next: NextFunction
): void {
    try {
        const token = req.cookies?.[PROFESSIONAL_COOKIE_NAME];

        if (!token || typeof token !== "string") {
            res.status(401).json({
                success: false,
                message: "Professional authentication required.",
            });
            return;
        }

        const decoded = jwt.verify(
            token,
            getProfessionalJwtSecret(),
            {
                algorithms: ["HS256"],
                issuer: "needoneservice-api",
                audience: "needoneservice-professional",
            }
        );

        if (typeof decoded === "string") {
            res.status(401).json({
                success: false,
                message: "Invalid professional session.",
            });
            return;
        }

        const payload = decoded as ProfessionalTokenPayload;
        const professionalId = Number(payload.sub);

        if (
            payload.role !== "professional" ||
            !Number.isSafeInteger(professionalId) ||
            professionalId <= 0
        ) {
            res.status(401).json({
                success: false,
                message: "Invalid professional session.",
            });
            return;
        }

        req.professional = {
            id: String(professionalId),
            role: "professional",
        };

        next();
    } catch (error) {
        if (
            error instanceof jwt.JsonWebTokenError ||
            error instanceof jwt.TokenExpiredError
        ) {
            res.status(401).json({
                success: false,
                message:
                    "Professional session expired or invalid. Please log in again.",
            });
            return;
        }

        console.error("Professional authentication error:", error);

        res.status(500).json({
            success: false,
            message: "Professional authentication failed.",
        });
    }
}
