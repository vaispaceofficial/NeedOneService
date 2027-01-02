
import { Router, type Request, type Response } from "express";
import {
    createHash,
    randomBytes,
    randomUUID,
} from "node:crypto";
import { pool } from "../config/database.js";

const router = Router();

const TRACKING_TOKEN_VALIDITY_DAYS = 30;

const getString = (value: unknown): string =>
    typeof value === "string" ? value.trim() : "";

const getStringArray = (value: unknown): string[] =>
    Array.isArray(value)
        ? value
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean)
        : [];

/* =========================================================
   CREATE SERVICE BOOKING
   POST /api/service-tracking/bookings

   Generates a private tracking token.
   Only the token hash is stored in PostgreSQL.
========================================================= */

router.post(
    "/bookings",
    async (req: Request, res: Response) => {
        try {
            const body = req.body as Record<string, unknown>;

            const customerName = getString(body.customerName);
            const customerPhone = getString(body.customerPhone);
            const serviceId = getString(body.serviceId);
            const serviceName = getString(body.serviceName);

            const commonIssues = getStringArray(body.commonIssues);
            const serviceTypes = getStringArray(body.serviceTypes);

            // Informational only. This is not used for authorization.
            const customerId = getString(body.customerId) || null;

            const preferredProfessionalId =
                getString(body.preferredProfessionalId) || null;

            // Validate required booking details.
            if (
                !customerName ||
                !/^[6-9]\d{9}$/.test(customerPhone) ||
                !serviceId ||
                !serviceName ||
                commonIssues.length === 0 ||
                serviceTypes.length === 0
            ) {
                res.status(400).json({
                    success: false,
                    message:
                        "Please provide valid customer and service booking details.",
                });
                return;
            }

            // Validate field lengths.
            if (
                customerName.length > 150 ||
                serviceId.length > 100 ||
                serviceName.length > 200 ||
                (customerId && customerId.length > 255) ||
                commonIssues.some((item) => item.length > 500) ||
                serviceTypes.some((item) => item.length > 500)
            ) {
                res.status(400).json({
                    success: false,
                    message:
                        "One or more booking fields exceed the permitted length.",
                });
                return;
            }

            // Verify the selected professional on the server.
            if (preferredProfessionalId) {
                if (!/^\d+$/.test(preferredProfessionalId)) {
                    res.status(400).json({
                        success: false,
                        message: "The selected professional is invalid.",
                    });
                    return;
                }

                const professionalResult = await pool.query(
                    `SELECT id
                     FROM public.professionals
                     WHERE id = $1
                       AND status IN ('Approved', 'Verified', 'Active')
                     LIMIT 1`,
                    [preferredProfessionalId]
                );

                if (professionalResult.rowCount === 0) {
                    res.status(400).json({
                        success: false,
                        message:
                            "The selected professional is unavailable. Please choose another professional.",
                    });
                    return;
                }
            }

            const requestId = randomUUID();

            // Generate a cryptographically secure private token.
            const trackingToken = randomBytes(32).toString("hex");

            // Store only the SHA-256 hash.
            const trackingTokenHash = createHash("sha256")
                .update(trackingToken)
                .digest("hex");

            const expiresAt = new Date(
                Date.now() +
                TRACKING_TOKEN_VALIDITY_DAYS * 24 * 60 * 60 * 1000
            );

            const commonIssue = commonIssues.join(", ");
            const serviceType = serviceTypes.join(", ");

            await pool.query(
                `INSERT INTO public.service_requests (
                    id,
                    customer_id,
                    customer_name,
                    customer_phone,
                    service_id,
                    service_name,
                    common_issue,
                    common_issues,
                    service_type,
                    service_types,
                    preferred_professional_id,
                    status,
                    tracking_token_hash,
                    tracking_token_expires_at
                )
                VALUES (
                    $1, $2, $3, $4, $5, $6, $7,
                    $8::jsonb, $9, $10::jsonb, $11,
                    'pending', $12, $13
                )`,
                [
                    requestId,
                    customerId,
                    customerName,
                    customerPhone,
                    serviceId,
                    serviceName,
                    commonIssue,
                    JSON.stringify(commonIssues),
                    serviceType,
                    JSON.stringify(serviceTypes),
                    preferredProfessionalId,
                    trackingTokenHash,
                    expiresAt,
                ]
            );

            // Return the raw token only once.
            // Never log it or put it in the URL.
            res.status(201).json({
                success: true,
                message: "Your service booking has been submitted.",
                booking: {
                    id: requestId,
                    status: "pending",
                    createdAt: new Date().toISOString(),
                    trackingToken,
                    trackingTokenExpiresAt: expiresAt.toISOString(),
                },
            });
        } catch (error) {
            console.error(
                "Service booking creation failed:",
                error
            );

            res.status(500).json({
                success: false,
                message:
                    "Unable to submit your service booking. Please try again.",
            });
        }
    }
);

/* =========================================================
   GET SERVICE TRACKING DETAILS
   GET /api/service-tracking/bookings/:bookingId

   Requires:
   Authorization: Bearer <private-tracking-token>

   The token must be valid, unexpired and not revoked.
========================================================= */

router.get(
    "/bookings/:bookingId",
    async (req: Request, res: Response) => {
        try {
            const bookingId = getString(req.params.bookingId);

            const authorization =
                req.get("authorization") || "";

            const tokenMatch = authorization.match(
                /^Bearer ([a-f0-9]{64})$/i
            );

            // Validate booking UUID and token format.
            if (
                !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
                    bookingId
                ) ||
                !tokenMatch
            ) {
                res.status(404).json({
                    success: false,
                    message:
                        "Booking not found or tracking access has expired.",
                });
                return;
            }

            const trackingTokenHash = createHash("sha256")
                .update(tokenMatch[1])
                .digest("hex");

            // Authorize access using the private token.
            const bookingResult = await pool.query(
                `SELECT
                    id,
                    customer_name,
                    customer_phone,
                    service_id,
                    service_name,
                    common_issue,
                    common_issues,
                    service_type,
                    service_types,
                    preferred_professional_id,
                    assigned_professional_id,
                    status,
                    created_at,
                    updated_at
                 FROM public.service_requests
                 WHERE id = $1
                   AND tracking_token_hash = $2
                   AND tracking_token_expires_at > NOW()
                   AND tracking_token_revoked_at IS NULL
                 LIMIT 1`,
                [bookingId, trackingTokenHash]
            );

            if (bookingResult.rowCount === 0) {
                res.status(404).json({
                    success: false,
                    message:
                        "Booking not found or tracking access has expired.",
                });
                return;
            }

            // Retrieve all tracking information for this booking.
            const [
                updates,
                messages,
                inspections,
                photos,
                parts,
                visits,
                charges,
                support,
                locations,
            ] = await Promise.all([
                pool.query(
                    `SELECT
                        id,
                        actor_role,
                        update_type,
                        message,
                        estimated_arrival_at,
                        created_at
                     FROM public.service_tracking_updates
                     WHERE service_request_id = $1
                     ORDER BY created_at ASC`,
                    [bookingId]
                ),

                pool.query(
                    `SELECT
                        id,
                        sender_role,
                        message,
                        read_at,
                        created_at
                     FROM public.service_messages
                     WHERE service_request_id = $1
                     ORDER BY created_at ASC`,
                    [bookingId]
                ),

                pool.query(
                    `SELECT
                        id,
                        professional_id,
                        issue_found,
                        diagnosis,
                        recommended_action,
                        customer_approval_status,
                        created_at,
                        updated_at
                     FROM public.service_inspections
                     WHERE service_request_id = $1
                     ORDER BY created_at DESC`,
                    [bookingId]
                ),

                pool.query(
                    `SELECT
                        p.id,
                        p.inspection_id,
                        p.storage_key,
                        p.original_filename,
                        p.mime_type,
                        p.file_size,
                        p.uploaded_at
                     FROM public.service_inspection_photos p
                     INNER JOIN public.service_inspections i
                        ON i.id = p.inspection_id
                     WHERE i.service_request_id = $1
                     ORDER BY p.uploaded_at ASC`,
                    [bookingId]
                ),

                pool.query(
                    `SELECT
                        p.id,
                        p.inspection_id,
                        p.part_name,
                        p.description,
                        p.quantity,
                        p.unit_cost,
                        p.total_cost,
                        p.approval_status,
                        p.created_at
                     FROM public.service_parts p
                     INNER JOIN public.service_inspections i
                        ON i.id = p.inspection_id
                     WHERE i.service_request_id = $1
                     ORDER BY p.created_at ASC`,
                    [bookingId]
                ),

                pool.query(
                    `SELECT
                        id,
                        visit_number,
                        visit_type,
                        scheduled_at,
                        arrived_at,
                        completed_at,
                        reason_for_visit,
                        visit_status,
                        created_at
                     FROM public.service_visits
                     WHERE service_request_id = $1
                     ORDER BY visit_number ASC`,
                    [bookingId]
                ),

                pool.query(
                    `SELECT
                        id,
                        inspection_id,
                        charge_type,
                        description,
                        service_amount,
                        parts_amount,
                        additional_amount,
                        total_amount,
                        approval_status,
                        created_at
                     FROM public.service_charges
                     WHERE service_request_id = $1
                     ORDER BY created_at ASC`,
                    [bookingId]
                ),

                pool.query(
                    `SELECT
                        id,
                        subject,
                        description,
                        support_status,
                        created_at,
                        updated_at
                     FROM public.service_support
                     WHERE service_request_id = $1
                     ORDER BY created_at DESC`,
                    [bookingId]
                ),

                pool.query(
                    `SELECT
                        latitude,
                        longitude,
                        accuracy_meters,
                        captured_at,
                        expires_at
                     FROM public.service_location_updates
                     WHERE service_request_id = $1
                       AND expires_at > NOW()
                     ORDER BY captured_at DESC
                     LIMIT 20`,
                    [bookingId]
                ),
            ]);

            res.status(200).json({
                success: true,

                booking: bookingResult.rows[0],

                tracking: {
                    updates: updates.rows,
                    messages: messages.rows,
                    inspections: inspections.rows,
                    photos: photos.rows,
                    parts: parts.rows,
                    visits: visits.rows,
                    charges: charges.rows,
                    support: support.rows,
                    locations: locations.rows,
                },
            });
        } catch (error) {
            console.error(
                "Service tracking retrieval failed:",
                error
            );

            res.status(500).json({
                success: false,
                message:
                    "Unable to load service tracking information.",
            });
        }
    }
);

export default router;
