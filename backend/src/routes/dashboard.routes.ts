import { Router, Request, Response } from "express";
import { pool } from "../config/database.js";
import { requireAdminPermission } from "../middleware/adminPermission.js";

const router = Router();

// ================================================
// ADMIN DASHBOARD STATISTICS
// GET /api/admin/dashboard/stats
// Protected by adminAuth in server.ts
// Requires Dashboard View permission
// ================================================

router.get(
    "/stats",
    requireAdminPermission("dashboard", "view"),
    async (_req: Request, res: Response) => {
        try {
            const [
                studentResult,
                vendorResult,
                internshipResult,
                applicationResult,
                complianceResult,
                recentResult,
            ] = await Promise.all([
                // STUDENT STATISTICS
                pool.query(`
                    SELECT
                        COUNT(*) AS total,
                        COUNT(*) FILTER (
                            WHERE status = 'Pending Review'
                        ) AS pending,
                        COUNT(*) FILTER (
                            WHERE status = 'Approved'
                        ) AS approved,
                        COUNT(*) FILTER (
                            WHERE status = 'Rejected'
                        ) AS rejected,
                        COUNT(*) FILTER (
                            WHERE status = 'Suspended'
                        ) AS suspended
                    FROM students
                `),

                // VENDOR STATISTICS
                pool.query(`
                    SELECT
                        COUNT(*) AS total,
                        COUNT(*) FILTER (
                            WHERE status = 'Pending Review'
                        ) AS pending,
                        COUNT(*) FILTER (
                            WHERE status = 'Approved'
                        ) AS approved,
                        COUNT(*) FILTER (
                            WHERE status = 'Rejected'
                        ) AS rejected,
                        COUNT(*) FILTER (
                            WHERE status = 'Suspended'
                        ) AS suspended
                    FROM vendors
                `),

                // INTERNSHIP STATISTICS
                pool.query(`
                    SELECT
                        COUNT(*) AS total,
                        COUNT(*) FILTER (
                            WHERE LOWER(status) = 'published'
                        ) AS published,
                        COUNT(*) FILTER (
                            WHERE LOWER(status) = 'draft'
                        ) AS draft,
                        COUNT(*) FILTER (
                            WHERE LOWER(status) = 'closed'
                        ) AS closed
                    FROM internships
                `),

                // INTERNSHIP APPLICATION STATISTICS
                pool.query(`
                    SELECT
                        COUNT(*) AS total,
                        COUNT(*) FILTER (
                            WHERE LOWER(status) IN ('pending', 'pending review')
                        ) AS pending,
                        COUNT(*) FILTER (
                            WHERE LOWER(status) IN ('approved', 'accepted')
                        ) AS approved,
                        COUNT(*) FILTER (
                            WHERE LOWER(status) IN ('rejected', 'declined')
                        ) AS rejected
                    FROM internship_applications
                `),

                // COMPLIANCE STATISTICS
                pool.query(`
                    SELECT
                        COUNT(*) AS total,
                        COUNT(*) FILTER (
                            WHERE review_status = 'Pending'
                        ) AS pending,
                        COUNT(*) FILTER (
                            WHERE review_status = 'Reviewed'
                        ) AS reviewed,
                        COUNT(*) FILTER (
                            WHERE review_status = 'Rejected'
                        ) AS rejected
                    FROM compliance_records
                `),

                // RECENT STUDENT AND VENDOR REGISTRATIONS
                pool.query(`
                    SELECT *
                    FROM (
                        SELECT
                            id::text AS id,
                            full_name AS name,
                            'Student' AS category,
                            status,
                            NULL::text AS location,
                            COALESCE(submitted_at, created_at) AS registered_at
                        FROM students

                        UNION ALL

                        SELECT
                            id::text AS id,
                            business_name AS name,
                            'Vendor' AS category,
                            status,
                            CONCAT_WS(', ', city, state) AS location,
                            COALESCE(submitted_at, created_at) AS registered_at
                        FROM vendors
                    ) AS registrations
                    ORDER BY registered_at DESC NULLS LAST
                    LIMIT 10
                `),
            ]);

            res.json({
                success: true,
                generatedAt: new Date().toISOString(),

                stats: {
                    students: studentResult.rows[0],
                    vendors: vendorResult.rows[0],
                    internships: internshipResult.rows[0],
                    internshipApplications: applicationResult.rows[0],
                    compliance: complianceResult.rows[0],
                },

                recentRegistrations: recentResult.rows,
            });
        } catch (error) {
            console.error("Admin dashboard statistics error:", error);

            res.status(500).json({
                success: false,
                message: "Failed to load dashboard statistics.",
            });
        }
    }
);

export default router;