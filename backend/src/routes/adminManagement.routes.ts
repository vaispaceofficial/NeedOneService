
import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../config/database.js";
import { ADMIN_MODULES } from "../middleware/adminPermission.js";

const router = Router();

const isValidId = (value: unknown): number | null => {
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        return null;
    }

    const id = Number(value);

    return Number.isSafeInteger(id) && id > 0 ? id : null;
};

// ================================================
// LIST ADMIN MEMBERS
// GET /api/admin/management
// ================================================

router.get("/", async (_req: Request, res: Response) => {
    try {
        const result = await pool.query(
            `SELECT
          a.id,
          a.admin_id,
          a.full_name,
          a.status,
          a.created_by,
          a.created_at,
          a.updated_at,
          COALESCE(
            json_agg(
              json_build_object(
                'moduleKey', p.module_key,
                'canView', p.can_view,
                'canManage', p.can_manage
              )
              ORDER BY p.module_key
            ) FILTER (WHERE p.id IS NOT NULL),
            '[]'::json
          ) AS permissions
       FROM public.admin_accounts a
       LEFT JOIN public.admin_permissions p
         ON p.admin_account_id = a.id
       GROUP BY a.id
       ORDER BY a.created_at DESC`
        );

        res.json({
            success: true,
            admins: result.rows,
            modules: ADMIN_MODULES,
        });
    } catch (error) {
        console.error("List admin members error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to retrieve admin members.",
        });
    }
});

// ================================================
// CREATE ADMIN MEMBER
// POST /api/admin/management
// ================================================

router.post("/", async (req: Request, res: Response) => {
    try {
        const adminId = String(req.body?.adminId || "").trim();
        const fullName = String(req.body?.fullName || "").trim();
        const password = String(req.body?.password || "");

        if (!adminId || !fullName || !password) {
            res.status(400).json({
                success: false,
                message: "Admin ID, full name and password are required.",
            });
            return;
        }

        if (adminId.length > 100 || fullName.length > 150) {
            res.status(400).json({
                success: false,
                message: "Admin ID or full name exceeds the allowed length.",
            });
            return;
        }

        if (password.length < 12 || password.length > 128) {
            res.status(400).json({
                success: false,
                message: "Password must contain between 12 and 128 characters.",
            });
            return;
        }

        if (adminId === process.env.ADMIN_ID) {
            res.status(409).json({
                success: false,
                message: "This Admin ID is reserved for the Super Admin.",
            });
            return;
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `INSERT INTO public.admin_accounts
         (admin_id, full_name, password_hash, role, status, created_by)
       VALUES ($1, $2, $3, 'admin', 'active', $4)
       RETURNING id, admin_id, full_name, role, status, created_at`,
            [
                adminId,
                fullName,
                passwordHash,
                req.admin?.id || null,
            ]
        );

        res.status(201).json({
            success: true,
            message: "Admin member created successfully. No page permissions have been granted.",
            admin: result.rows[0],
        });
    } catch (error) {
        const dbError = error as { code?: string };

        if (dbError.code === "23505") {
            res.status(409).json({
                success: false,
                message: "An admin account with this Admin ID already exists.",
            });
            return;
        }

        console.error("Create admin member error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to create admin member.",
        });
    }
});

// ================================================
// REPLACE ADMIN PAGE PERMISSIONS
// PUT /api/admin/management/:id/permissions
// ================================================

router.put(
    "/:id/permissions",
    async (req: Request, res: Response) => {
        const accountId = isValidId(req.params.id);

        if (!accountId) {
            res.status(400).json({
                success: false,
                message: "Invalid admin account ID.",
            });
            return;
        }

        const permissions = req.body?.permissions;

        if (!Array.isArray(permissions)) {
            res.status(400).json({
                success: false,
                message: "Permissions must be an array.",
            });
            return;
        }

        const seenModules = new Set<string>();

        for (const permission of permissions) {
            const moduleKey = permission?.moduleKey;

            if (
                typeof moduleKey !== "string" ||
                !ADMIN_MODULES.includes(
                    moduleKey as (typeof ADMIN_MODULES)[number]
                ) ||
                seenModules.has(moduleKey)
            ) {
                res.status(400).json({
                    success: false,
                    message: "Invalid or duplicate permission module.",
                });
                return;
            }

            if (
                typeof permission.canView !== "boolean" ||
                typeof permission.canManage !== "boolean"
            ) {
                res.status(400).json({
                    success: false,
                    message: "Each permission must specify canView and canManage.",
                });
                return;
            }

            if (permission.canManage && !permission.canView) {
                res.status(400).json({
                    success: false,
                    message: "Manage permission requires view permission.",
                });
                return;
            }

            seenModules.add(moduleKey);
        }

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            const account = await client.query(
                `SELECT id
         FROM public.admin_accounts
         WHERE id = $1
         FOR UPDATE`,
                [accountId]
            );

            if (account.rows.length === 0) {
                await client.query("ROLLBACK");

                res.status(404).json({
                    success: false,
                    message: "Admin account not found.",
                });
                return;
            }

            // Replace the entire permission set.
            // Modules omitted from the request are revoked.
            await client.query(
                `DELETE FROM public.admin_permissions
         WHERE admin_account_id = $1`,
                [accountId]
            );

            for (const permission of permissions) {
                if (!permission.canView && !permission.canManage) {
                    continue;
                }

                await client.query(
                    `INSERT INTO public.admin_permissions
             (admin_account_id, module_key, can_view, can_manage)
           VALUES ($1, $2, $3, $4)`,
                    [
                        accountId,
                        permission.moduleKey,
                        permission.canView,
                        permission.canManage,
                    ]
                );
            }

            await client.query("COMMIT");

            res.json({
                success: true,
                message: "Admin permissions updated successfully.",
            });
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    }
);

// ================================================
// ENABLE OR DISABLE ADMIN MEMBER
// PATCH /api/admin/management/:id/status
// ================================================

router.patch(
    "/:id/status",
    async (req: Request, res: Response) => {
        try {
            const accountId = isValidId(req.params.id);
            const status = req.body?.status;

            if (!accountId) {
                res.status(400).json({
                    success: false,
                    message: "Invalid admin account ID.",
                });
                return;
            }

            if (!["active", "disabled"].includes(status)) {
                res.status(400).json({
                    success: false,
                    message: "Status must be active or disabled.",
                });
                return;
            }

            const result = await pool.query(
                `UPDATE public.admin_accounts
         SET status = $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING id, admin_id, full_name, status`,
                [status, accountId]
            );

            if (result.rows.length === 0) {
                res.status(404).json({
                    success: false,
                    message: "Admin account not found.",
                });
                return;
            }

            res.json({
                success: true,
                message: `Admin account ${status} successfully.`,
                admin: result.rows[0],
            });
        } catch (error) {
            console.error("Update admin status error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to update admin account status.",
            });
        }
    }
);

export default router;
