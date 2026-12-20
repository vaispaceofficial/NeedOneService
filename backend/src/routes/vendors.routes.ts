
import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../config/database.js";
import {
    vendorAuth,
    createVendorToken,
    setVendorCookie,
    clearVendorCookie,
} from "../middleware/vendorAuth.js";

const router = Router();

const getString = (value: unknown): string =>
    typeof value === "string" ? value.trim() : "";

const getOptionalString = (value: unknown): string | null =>
    getString(value) || null;

const isValidMobile = (value: string): boolean =>
    /^[6-9]\d{9}$/.test(value);

const isValidEmail = (value: string): boolean =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const isValidId = (value: number): boolean =>
    Number.isSafeInteger(value) && value > 0;

function getLegalAcceptance(body: Record<string, unknown>) {
    const legal =
        body.legalAcceptance &&
        typeof body.legalAcceptance === "object" &&
        !Array.isArray(body.legalAcceptance)
            ? body.legalAcceptance as Record<string, unknown>
            : {};

    return {
        termsAccepted: legal.termsAccepted === true,
        privacyAccepted: legal.privacyAccepted === true,
        termsDocumentId: Number(legal.termsDocumentId),
        termsVersion: Number(legal.termsVersion),
        privacyDocumentId: Number(legal.privacyDocumentId),
        privacyVersion: Number(legal.privacyVersion),
    };
}

function buildRegistrationData(body: Record<string, unknown>) {
    // Explicit allowlist: passwords, bank details, identity document
    // numbers and uploaded file contents are never stored here.
    return {
        alternateMobile: getOptionalString(body.alternateMobile),
        products: getOptionalString(body.products),
        productBrands: getOptionalString(body.productBrands),
        productDescription: getOptionalString(body.productDescription),
        minimumOrder: getOptionalString(body.minimumOrder),
        deliveryAvailable: getOptionalString(body.deliveryAvailable),
        deliveryRadius: getOptionalString(body.deliveryRadius),
        shippingMethod: getOptionalString(body.shippingMethod),
        returnPolicy: getOptionalString(body.returnPolicy),
    };
}

function sendVendorResponse(
    vendor: Record<string, any>,
    res: Response,
    statusCode = 200
) {
    const registrationData =
        vendor.registration_data &&
        typeof vendor.registration_data === "object"
            ? vendor.registration_data
            : {};

    res.status(statusCode).json({
        success: true,
        vendor: {
            ...registrationData,
            id: vendor.id,
            vendorId: vendor.vendor_code || String(vendor.id),
            role: "vendor",
            accountType: "vendor",
            fullName: vendor.full_name,
            name: vendor.full_name,
            mobile: vendor.mobile,
            phone: vendor.mobile,
            email: vendor.email,
            businessName: vendor.business_name,
            businessType: vendor.business_type,
            businessCategory: vendor.business_category,
            gstNumber: vendor.gst_number,
            panNumber: vendor.pan_number,
            businessAddress: vendor.business_address,
            city: vendor.city,
            state: vendor.state,
            pincode: vendor.pincode,
            status: vendor.status,
            registrationStatus: vendor.status,
            registeredAt: vendor.submitted_at,
            submittedAt: vendor.submitted_at,
            updatedAt: vendor.updated_at,
        },
    });
}

// ================================================
// VENDOR REGISTRATION
// POST /api/vendors/register
// ================================================

router.post("/register", async (req: Request, res: Response) => {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
        const body = req.body as Record<string, unknown>;

        const fullName = getString(body.fullName);
        const mobile = getString(body.mobile);
        const email = getString(body.email).toLowerCase();
        const businessName = getString(body.businessName);
        const businessType = getOptionalString(body.businessType);
        const businessCategory = getOptionalString(body.businessCategory);
        const businessAddress = getString(body.businessAddress);
        const city = getString(body.city);
        const state = getString(body.state);
        const pincode = getString(body.pincode);
        const gstNumber = getOptionalString(body.gstNumber)?.toUpperCase() ?? null;
        const panNumber = getOptionalString(body.panNumber)?.toUpperCase() ?? null;

        const password = getString(body.password);
        const confirmPassword = getString(body.confirmPassword);

        if (
            !fullName ||
            !mobile ||
            !email ||
            !businessName ||
            !businessAddress ||
            !city ||
            !state ||
            !pincode
        ) {
            res.status(400).json({
                success: false,
                message: "Please complete all required contact and business fields.",
            });
            return;
        }

        if (!isValidMobile(mobile)) {
            res.status(400).json({
                success: false,
                message: "Enter a valid 10-digit Indian mobile number.",
            });
            return;
        }

        if (!isValidEmail(email)) {
            res.status(400).json({
                success: false,
                message: "Enter a valid email address.",
            });
            return;
        }

        if (
            fullName.length > 150 ||
            mobile.length > 20 ||
            email.length > 255 ||
            businessName.length > 200 ||
            pincode.length > 10
        ) {
            res.status(400).json({
                success: false,
                message: "One or more registration fields are too long.",
            });
            return;
        }

        if (!/^\d{6}$/.test(pincode)) {
            res.status(400).json({
                success: false,
                message: "Enter a valid 6-digit PIN code.",
            });
            return;
        }

        if (password.length < 8 || password.length > 72) {
            res.status(400).json({
                success: false,
                message: "Password must contain between 8 and 72 characters.",
            });
            return;
        }

        if (password !== confirmPassword) {
            res.status(400).json({
                success: false,
                message: "Passwords do not match.",
            });
            return;
        }

        const legal = getLegalAcceptance(body);

        if (
            !legal.termsAccepted ||
            !legal.privacyAccepted ||
            !isValidId(legal.termsDocumentId) ||
            !isValidId(legal.termsVersion) ||
            !isValidId(legal.privacyDocumentId) ||
            !isValidId(legal.privacyVersion)
        ) {
            res.status(400).json({
                success: false,
                message: "Please accept both current Vendor legal documents.",
            });
            return;
        }

        const registrationData = buildRegistrationData(body);
        const passwordHash = await bcrypt.hash(password, 12);

        await client.query("BEGIN");
        transactionStarted = true;

        // Verify both documents are still the current published versions.
        const policiesResult = await client.query(
            `SELECT
                d.id AS document_id,
                d.document_type,
                v.version_number,
                v.title,
                v.published_at
             FROM policy_documents d
             INNER JOIN policy_document_versions v
                ON v.policy_document_id = d.id
                AND v.version_number = d.current_version
             WHERE d.partner_type = 'Vendor'
                AND d.status = 'Published'
                AND (
                    (
                        d.id = $1
                        AND d.document_type = 'Terms & Conditions'
                        AND v.version_number = $2
                    )
                    OR
                    (
                        d.id = $3
                        AND d.document_type = 'Privacy Policy'
                        AND v.version_number = $4
                    )
                )`,
            [
                legal.termsDocumentId,
                legal.termsVersion,
                legal.privacyDocumentId,
                legal.privacyVersion,
            ]
        );

        const termsPolicy = policiesResult.rows.find(
            (item) =>
                Number(item.document_id) === legal.termsDocumentId &&
                item.document_type === "Terms & Conditions" &&
                Number(item.version_number) === legal.termsVersion
        );

        const privacyPolicy = policiesResult.rows.find(
            (item) =>
                Number(item.document_id) === legal.privacyDocumentId &&
                item.document_type === "Privacy Policy" &&
                Number(item.version_number) === legal.privacyVersion
        );

        if (!termsPolicy || !privacyPolicy) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            res.status(409).json({
                success: false,
                message: "Vendor policies have changed. Reload and accept the latest versions.",
            });
            return;
        }

        const duplicate = await client.query(
            `SELECT id
             FROM vendors
             WHERE mobile = $1 OR LOWER(email) = LOWER($2)
             LIMIT 1`,
            [mobile, email]
        );

        if (duplicate.rows.length > 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            res.status(409).json({
                success: false,
                message: "A vendor account already exists with this email or mobile number.",
            });
            return;
        }

        const acceptedAt = new Date().toISOString();

        const legalAcceptance = {
            termsAccepted: true,
            termsDocumentId: legal.termsDocumentId,
            termsVersion: legal.termsVersion,
            termsAcceptedAt: acceptedAt,
            privacyAccepted: true,
            privacyDocumentId: legal.privacyDocumentId,
            privacyVersion: legal.privacyVersion,
            privacyAcceptedAt: acceptedAt,
            acceptedAt,
        };

        const vendorResult = await client.query(
            `INSERT INTO vendors (
                full_name,
                mobile,
                email,
                business_name,
                business_type,
                business_category,
                gst_number,
                pan_number,
                business_address,
                city,
                state,
                pincode,
                registration_data,
                legal_acceptance,
                status,
                submitted_at,
                created_at,
                updated_at
             )
             VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
                $13::jsonb, $14::jsonb, 'Pending Review',
                NOW(), NOW(), NOW()
             )
             RETURNING *`,
            [
                fullName,
                mobile,
                email,
                businessName,
                businessType,
                businessCategory,
                gstNumber,
                panNumber,
                businessAddress,
                city,
                state,
                pincode,
                JSON.stringify(registrationData),
                JSON.stringify(legalAcceptance),
            ]
        );

        const vendor = vendorResult.rows[0];

        const vendorCode = `VND-${vendor.id}`;

        await client.query(
            `UPDATE vendors SET vendor_code = $1 WHERE id = $2`,
            [vendorCode, vendor.id]
        );

        await client.query(
            `INSERT INTO vendor_auth (
                vendor_id,
                password_hash,
                created_at,
                updated_at
             )
             VALUES ($1, $2, NOW(), NOW())`,
            [vendor.id, passwordHash]
        );

        const acceptedPolicies = [
            {
                policy: termsPolicy,
                recordType: "Terms & Conditions Accepted",
            },
            {
                policy: privacyPolicy,
                recordType: "Privacy Policy Accepted",
            },
        ];

        for (const item of acceptedPolicies) {
            const policy = item.policy;

            const detail = JSON.stringify({
                document_title: policy.title,
                document_id: Number(policy.document_id),
                version_number: Number(policy.version_number),
                published_at: policy.published_at,
                accepted_at: acceptedAt,
                acceptance_method: "Vendor registration",
            });

            await client.query(
                `INSERT INTO compliance_records (
                    partner_type,
                    partner_id,
                    partner_name,
                    email,
                    phone,
                    record_type,
                    document_number,
                    document_url,
                    detail,
                    admin_notes,
                    review_status,
                    created_at,
                    updated_at
                 )
                 VALUES (
                    'Vendor', $1, $2, $3, $4, $5, $6,
                    NULL, $7, NULL, 'Pending', NOW(), NOW()
                 )`,
                [
                    String(vendor.id),
                    fullName,
                    email,
                    mobile,
                    item.recordType,
                    `Document ID: ${policy.document_id} | Version: ${policy.version_number}`,
                    detail,
                ]
            );
        }

        await client.query("COMMIT");
        transactionStarted = false;

        const token = createVendorToken(vendor.id);
        setVendorCookie(res, token);

        sendVendorResponse(vendor, res, 201);
    } catch (error) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
        }

        console.error("Vendor registration error:", error);

        const pgError = error as { code?: string };

        if (pgError.code === "23505") {
            res.status(409).json({
                success: false,
                message: "A vendor account already exists with these details.",
            });
            return;
        }

        res.status(500).json({
            success: false,
            message: "Unable to complete vendor registration.",
        });
    } finally {
        client.release();
    }
});

// ================================================
// VENDOR LOGIN
// POST /api/vendors/auth/login
// ================================================

router.post("/auth/login", async (req: Request, res: Response) => {
    try {
        const identifier = getString(
            req.body?.identifier ||
            req.body?.email ||
            req.body?.mobile
        ).toLowerCase();

        const password = getString(req.body?.password);

        if (!identifier || !password) {
            res.status(400).json({
                success: false,
                message: "Enter your registered email or mobile and password.",
            });
            return;
        }

        const result = await pool.query(
            `SELECT
                v.*,
                a.password_hash
             FROM vendors v
             INNER JOIN vendor_auth a ON a.vendor_id = v.id
             WHERE LOWER(v.email) = LOWER($1)
                OR v.mobile = $1
             LIMIT 1`,
            [identifier]
        );

        if (result.rows.length === 0) {
            res.status(401).json({
                success: false,
                message: "Invalid email/mobile or password.",
            });
            return;
        }

        const vendor = result.rows[0];

        const passwordMatches = await bcrypt.compare(
            password,
            vendor.password_hash
        );

        if (!passwordMatches) {
            res.status(401).json({
                success: false,
                message: "Invalid email/mobile or password.",
            });
            return;
        }

        if (
            vendor.status === "Rejected" ||
            vendor.status === "Suspended"
        ) {
            res.status(403).json({
                success: false,
                message: `Your vendor account is ${vendor.status.toLowerCase()}. Please contact support.`,
            });
            return;
        }

        delete vendor.password_hash;

        const token = createVendorToken(vendor.id);
        setVendorCookie(res, token);

        sendVendorResponse(vendor, res);
    } catch (error) {
        console.error("Vendor login error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to sign in. Please try again.",
        });
    }
});

// ================================================
// VERIFY VENDOR SESSION
// GET /api/vendors/auth/me
// ================================================

router.get(
    "/auth/me",
    vendorAuth,
    async (req: Request, res: Response) => {
        try {
            const result = await pool.query(
                `SELECT *
                 FROM vendors
                 WHERE id = $1
                 LIMIT 1`,
                [req.vendor!.id]
            );

            if (result.rows.length === 0) {
                clearVendorCookie(res);

                res.status(401).json({
                    success: false,
                    message: "Vendor account not found.",
                });
                return;
            }

            const vendor = result.rows[0];

            if (
                vendor.status === "Rejected" ||
                vendor.status === "Suspended"
            ) {
                clearVendorCookie(res);

                res.status(403).json({
                    success: false,
                    message: "Your vendor account is not active.",
                });
                return;
            }

            sendVendorResponse(vendor, res);
        } catch (error) {
            console.error("Vendor session verification error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to verify vendor session.",
            });
        }
    }
);

// ================================================
// VENDOR LOGOUT
// POST /api/vendors/auth/logout
// ================================================

router.post("/auth/logout", (_req: Request, res: Response) => {
    clearVendorCookie(res);

    res.json({
        success: true,
        message: "Vendor signed out successfully.",
    });
});

export default router;
