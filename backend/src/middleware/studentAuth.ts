
import type { Request, Response, NextFunction } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";

export const STUDENT_COOKIE_NAME = "nos_student_token";

export interface StudentSession {
    id: string;
    role: "student";
}

declare global {
    namespace Express {
        interface Request {
            student?: StudentSession;
        }
    }
}

interface StudentTokenPayload extends JwtPayload {
    sub: string;
    role: "student";
}

export function getStudentJwtSecret(): string {
    const secret = process.env.STUDENT_JWT_SECRET;

    if (!secret || secret.length < 64) {
        throw new Error(
            "STUDENT_JWT_SECRET is missing or too short. Configure a secure secret in .env."
        );
    }

    return secret;
}

export function createStudentToken(studentId: number | string): string {
    return jwt.sign(
        {
            role: "student",
        },
        getStudentJwtSecret(),
        {
            algorithm: "HS256",
            subject: String(studentId),
            issuer: "needoneservice-api",
            audience: "needoneservice-student",
            expiresIn: "7d",
        }
    );
}

export function setStudentCookie(res: Response, token: string): void {
    res.cookie(STUDENT_COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
}

export function clearStudentCookie(res: Response): void {
    res.clearCookie(STUDENT_COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
    });
}

export function studentAuth(
    req: Request,
    res: Response,
    next: NextFunction
): void {
    try {
        const token = req.cookies?.[STUDENT_COOKIE_NAME];

        if (!token || typeof token !== "string") {
            res.status(401).json({
                success: false,
                message: "Student authentication required.",
            });
            return;
        }

        const decoded = jwt.verify(token, getStudentJwtSecret(), {
            algorithms: ["HS256"],
            issuer: "needoneservice-api",
            audience: "needoneservice-student",
        });

        if (
            typeof decoded === "string" ||
            !decoded.sub ||
            decoded.role !== "student" ||
            !/^\d+$/.test(decoded.sub) ||
            Number(decoded.sub) <= 0
        ) {
            res.status(401).json({
                success: false,
                message: "Invalid student session.",
            });
            return;
        }

        const payload = decoded as StudentTokenPayload;

        req.student = {
            id: payload.sub,
            role: "student",
        };

        next();
    } catch (error) {
        if (
            error instanceof jwt.JsonWebTokenError ||
            error instanceof jwt.TokenExpiredError
        ) {
            res.status(401).json({
                success: false,
                message: "Your student session is invalid or has expired. Please sign in again.",
            });
            return;
        }

        console.error("Student authentication error:", error);

        res.status(500).json({
            success: false,
            message: "Could not verify student authentication.",
        });
    }
}
