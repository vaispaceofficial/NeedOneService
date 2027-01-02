
import "dotenv/config";

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import { pool } from "./config/database.js";

// Routes
import complianceRoutes from "./routes/compliance.routes.js";
import legalDocumentsRoutes from "./routes/legalDocuments.routes.js";
import registrationConsentRoutes from "./routes/registrationConsent.routes.js";
import studentsRoutes from "./routes/students.routes.js";
import adminAuthRoutes from "./routes/adminAuth.routes.js";
import adminStudentsRoutes from "./routes/adminStudents.routes.js";
import adminInternshipsRoutes from "./routes/adminInternships.routes.js";
import adminProfessionalsRoutes from "./routes/adminProfessionals.routes.js";
import vendorsRoutes from "./routes/vendors.routes.js";
import professionalsRoutes from "./routes/professionals.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import adminManagementRoutes from "./routes/adminManagement.routes.js";
import serviceTrackingRoutes from "./routes/serviceTracking.routes.js";

import { requireSuperAdmin } from "./middleware/adminPermission.js";
import { adminAuth } from "./middleware/adminAuth.js";

const app = express();

// ================================================
// MIDDLEWARE
// ================================================

app.use(
    cors({
        origin: "http://localhost:5173",
        credentials: true,
    })
);

app.use(express.json());
app.use(cookieParser());

// ================================================
// ADMIN AUTHENTICATION
// ================================================

app.use("/api/admin/auth", adminAuthRoutes);

// ================================================
// PROTECTED ADMIN ROUTES
// ================================================

app.use(
    "/api/admin/compliance",
    adminAuth,
    complianceRoutes
);

app.use(
    "/api/admin/students",
    adminAuth,
    adminStudentsRoutes
);

app.use(
    "/api/admin/internships",
    adminAuth,
    adminInternshipsRoutes
);

app.use(
    "/api/admin/professionals",
    adminAuth,
    adminProfessionalsRoutes
);

app.use(
    "/api/admin/dashboard",
    adminAuth,
    dashboardRoutes
);

app.use(
    "/api/admin/management",
    adminAuth,
    requireSuperAdmin,
    adminManagementRoutes
);

// ================================================
// PUBLIC ROUTES
// ================================================

app.use(
    "/api/legal-documents/admin",
    adminAuth
);

app.use("/api/legal-documents", legalDocumentsRoutes);

app.use("/api/registration-consents", registrationConsentRoutes);

app.use("/api/students", studentsRoutes);

app.use("/api/vendors", vendorsRoutes);
app.use("/api/professionals", professionalsRoutes);

app.use("/api/service-tracking", serviceTrackingRoutes);

// ================================================
// API ROOT
// ================================================

app.get("/api", (_req, res) => {
    res.json({
        success: true,
        message: "Need One Service API is running",
    });
});

// ================================================
// DATABASE HEALTH CHECK
// ================================================

app.get("/api/health", async (_req, res) => {
    try {
        const result = await pool.query(
            "SELECT NOW() AS database_time"
        );

        res.json({
            success: true,
            status: "healthy",
            service: "Need One Service Backend",
            database: "connected",
            databaseTime: result.rows[0].database_time,
        });
    } catch (error) {
        console.error("Database health check failed:", error);

        res.status(500).json({
            success: false,
            status: "unhealthy",
            database: "disconnected",
            message: "Could not connect to PostgreSQL",
        });
    }
});

// Export Express app for the root Hostinger server.
// Do not call app.listen() here.
export default app;
