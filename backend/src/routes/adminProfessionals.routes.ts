import { Router, Request, Response } from 'express';
import { pool } from '../config/database.js';
import { requireAdminPermission } from '../middleware/adminPermission.js';

const router = Router();

const isValidId = (id: string) => /^\d+$/.test(id) && Number(id) > 0;

const validStatuses = [
    'Pending',
    'Approved',
    'Verified',
    'Active',
    'Suspended',
    'Blocked',
    'Rejected',
];

// GET PROFESSIONAL STATISTICS
router.get(
    '/stats',
    requireAdminPermission('professionals', 'view'),
    async (_req: Request, res: Response) => {
        try {
            const result = await pool.query(`
                SELECT
                    COUNT(*) AS total,
                    COUNT(*) FILTER (WHERE status = 'Pending') AS pending,
                    COUNT(*) FILTER (WHERE account_state = 'Active') AS active,
                    COUNT(*) FILTER (WHERE account_state = 'Suspended') AS suspended,
                    COUNT(*) FILTER (WHERE account_state = 'Blocked') AS blocked,
                    COUNT(*) FILTER (WHERE account_state = 'Rejected' OR status = 'Rejected') AS rejected
                FROM public.professionals
            `);

            res.json({ success: true, stats: result.rows[0] });
        } catch (error) {
            console.error('Professional statistics error:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to fetch professional statistics.',
            });
        }
    }
);

// GET PROFESSIONAL APPLICATIONS
router.get(
    '/',
    requireAdminPermission('professionals', 'view'),
    async (req: Request, res: Response) => {
        try {
            const search = String(req.query.search || '').trim();
            const status = String(req.query.status || '').trim();
            const page = Math.max(1, Number(req.query.page) || 1);
            const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
            const offset = (page - 1) * limit;

            if (status && !validStatuses.includes(status)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid professional status.',
                });
                return;
            }

            const result = await pool.query(
                `
                SELECT
                    p.*,
                    s.plan_name AS subscription_plan,
                    s.subscription_status,
                    s.trial_started_at,
                    s.trial_ends_at,
                    s.subscription_started_at,
                    s.subscription_ends_at
                FROM public.professionals p
                LEFT JOIN LATERAL (
                    SELECT *
                    FROM public.professional_subscriptions
                    WHERE professional_id = p.id
                    ORDER BY created_at DESC, id DESC
                    LIMIT 1
                ) s ON true
                WHERE
                    (
                        $1 = ''
                        OR p.full_name ILIKE '%' || $1 || '%'
                        OR p.mobile ILIKE '%' || $1 || '%'
                        OR p.email ILIKE '%' || $1 || '%'
                        OR p.professional_code ILIKE '%' || $1 || '%'
                    )
                    AND ($2 = '' OR p.status = $2 OR p.account_state = $2)
                ORDER BY p.submitted_at DESC, p.id DESC
                LIMIT $3 OFFSET $4
                `,
                [search, status, limit, offset]
            );

            const countResult = await pool.query(
                `
                SELECT COUNT(*) AS total
                FROM public.professionals p
                WHERE
                    (
                        $1 = ''
                        OR p.full_name ILIKE '%' || $1 || '%'
                        OR p.mobile ILIKE '%' || $1 || '%'
                        OR p.email ILIKE '%' || $1 || '%'
                        OR p.professional_code ILIKE '%' || $1 || '%'
                    )
                    AND ($2 = '' OR p.status = $2 OR p.account_state = $2)
                `,
                [search, status]
            );

            const total = Number(countResult.rows[0].total);

            res.json({
                success: true,
                professionals: result.rows,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
            });
        } catch (error) {
            console.error('Fetch professionals error:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to fetch professionals.',
            });
        }
    }
);

// GET ONE PROFESSIONAL WITH DOCUMENTS, REMARKS AND SUBSCRIPTION HISTORY
router.get(
    '/:id',
    requireAdminPermission('professionals', 'view'),
    async (req: Request, res: Response) => {
        try {
            const id = String(req.params.id);

            if (!isValidId(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid professional ID.',
                });
                return;
            }

            const professionalResult = await pool.query(
                'SELECT * FROM public.professionals WHERE id = $1 LIMIT 1',
                [id]
            );

            if (professionalResult.rows.length === 0) {
                res.status(404).json({
                    success: false,
                    message: 'Professional not found.',
                });
                return;
            }

            const [documents, remarks, subscriptions] = await Promise.all([
                pool.query(
                    `SELECT id, document_type, title, original_filename,
                            mime_type, file_size, review_status, admin_notes,
                            uploaded_at, reviewed_at
                     FROM public.professional_documents
                     WHERE professional_id = $1
                     ORDER BY uploaded_at DESC, id DESC`,
                    [id]
                ),
                pool.query(
                    `SELECT id, message, remark_type, warning_number,
                            read_at, admin_review_required, admin_review_status,
                            reviewed_at, created_at
                     FROM public.professional_remarks
                     WHERE professional_id = $1
                     ORDER BY created_at DESC, id DESC`,
                    [id]
                ),
                pool.query(
                    `SELECT id, plan_name, amount, currency, subscription_status,
                            trial_started_at, trial_ends_at,
                            subscription_started_at, subscription_ends_at,
                            payment_reference, payment_status, created_at
                     FROM public.professional_subscriptions
                     WHERE professional_id = $1
                     ORDER BY created_at DESC, id DESC`,
                    [id]
                ),
            ]);

            res.json({
                success: true,
                professional: professionalResult.rows[0],
                documents: documents.rows,
                remarks: remarks.rows,
                subscriptions: subscriptions.rows,
            });
        } catch (error) {
            console.error('Fetch professional details error:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to fetch professional details.',
            });
        }
    }
);


// APPROVE PROFESSIONAL AND START FREE TRIAL
router.post(
    '/:id/approve',
    requireAdminPermission('professionals', 'manage'),
    async (req: Request, res: Response) => {
        const id = req.params.id;

        if (typeof id !== 'string' || !isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid professional ID.',
            });
        }

        const client = await pool.connect();
        let transactionStarted = false;

        try {
            await client.query('BEGIN');
            transactionStarted = true;

            // Lock the professional to prevent duplicate approvals.
            const professionalResult = await client.query(
                `SELECT id, full_name, status, account_state
                 FROM public.professionals
                 WHERE id = $1
                 FOR UPDATE`,
                [id]
            );

            if (professionalResult.rows.length === 0) {
                await client.query('ROLLBACK');
                transactionStarted = false;

                return res.status(404).json({
                    success: false,
                    message: 'Professional not found.',
                });
            }

            // Approve and activate the professional account.
            const updatedResult = await client.query(
                `UPDATE public.professionals
                 SET status = 'Approved',
                     account_state = 'Active',
                     rejection_reason = NULL,
                     suspension_duration = NULL,
                     suspension_until = NULL,
                     reviewed_at = NOW(),
                     reviewed_by = $2,
                     updated_at = NOW()
                 WHERE id = $1
                 RETURNING *`,
                [id, req.admin?.accountId ?? null]
            );

            // Create the free trial only once.
            // Repeated approvals must never restart the trial.
            await client.query(
                `INSERT INTO public.professional_subscriptions (
                    professional_id,
                    plan_name,
                    amount,
                    currency,
                    subscription_status,
                    trial_started_at,
                    trial_ends_at
                )
                VALUES (
                    $1,
                    'Free Trial',
                    0,
                    'INR',
                    'Free Trial',
                    NOW(),
                    NOW() + INTERVAL '30 days'
                )
                ON CONFLICT (professional_id)
                WHERE plan_name = 'Free Trial'
                DO NOTHING`,
                [id]
            );

            const trialResult = await client.query(
                `SELECT id, plan_name, amount, currency,
                        subscription_status, trial_started_at,
                        trial_ends_at
                 FROM public.professional_subscriptions
                 WHERE professional_id = $1
                   AND plan_name = 'Free Trial'
                 LIMIT 1`,
                [id]
            );

            await client.query('COMMIT');
            transactionStarted = false;

            return res.json({
                success: true,
                message: 'Professional approved successfully.',
                professional: updatedResult.rows[0],
                trial: trialResult.rows[0] ?? null,
            });
        } catch (error) {
            if (transactionStarted) {
                await client.query('ROLLBACK').catch(() => { });
            }

            console.error('Approve professional error:', error);

            return res.status(500).json({
                success: false,
                message: 'Failed to approve professional.',
            });
        } finally {
            client.release();
        }
    }
);


export default router;
