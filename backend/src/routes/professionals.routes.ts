import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../config/database.js";

const router = Router();

const getString = (value: unknown): string =>
    typeof value === "string" ? value.trim() : "";

const getOptionalString = (value: unknown): string | null =>
    getString(value) || null;

const getStringArray = (value: unknown): string[] =>
    Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean)
        : [];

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

function buildApplicationData(body: Record<string, unknown>) {
    // Never store passwords, identity numbers, or uploaded file contents here.
    return {
        whatsapp: getOptionalString(body.whatsapp),
        dateOfBirth: getOptionalString(body.dob),
        gender: getOptionalString(body.gender),
        address: getOptionalString(body.address),
        pincode: getOptionalString(body.pincode),
        currentOccupation: getOptionalString(body.currentOccupation),
        previousEmployer: getOptionalString(body.previousEmployer),
        previousExperience: getOptionalString(body.previousExperience),
        idType: getOptionalString(body.idType),
        startTime: getOptionalString(body.startTime),
        endTime: getOptionalString(body.endTime),
        emergencyAvailability: getOptionalString(body.emergencyAvailability),
        verificationConsent: body.verificationConsent === true,
    };
}

router.post("/register", async (req: Request, res: Response) => {
    let client;

    try {
        const body = req.body as Record<string, unknown>;

        const fullName = getString(body.fullName);
        const mobile = getString(body.mobile);
        const email = getString(body.email).toLowerCase();
        const city = getString(body.city);
        const state = getString(body.state);
        const category = getString(body.category);
        const services = getStringArray(body.services);
        const experience = getOptionalString(body.experience);
        const workType = getOptionalString(body.workType);
        const workingDays = getStringArray(body.workingDays);
        const serviceArea = getOptionalString(body.serviceArea);
        const password = getString(body.password);
        const confirmPassword = getString(body.confirmPassword);

        if (!fullName || !mobile || !email || !city || !state || !category) {
            res.status(400).json({
                success: false,
                message: "Please complete all required professional and contact fields.",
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
            city.length > 100 ||
            state.length > 100 ||
            category.length > 150
        ) {
            res.status(400).json({
                success: false,
                message: "One or more registration fields are too long.",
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
                message: "Please accept both current Professional legal documents.",
            });
            return;
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const applicationData = buildApplicationData(body);

        client = await pool.connect();
        await client.query("BEGIN");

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
             WHERE d.partner_type = 'Professional'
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

            res.status(409).json({
                success: false,
                message: "Professional policies have changed. Reload and accept the latest versions.",
            });
            return;
        }

        const duplicate = await client.query(
            `SELECT id
             FROM professionals
             WHERE mobile = $1 OR LOWER(email) = LOWER($2)
             LIMIT 1`,
            [mobile, email]
        );

        if (duplicate.rows.length > 0) {
            await client.query("ROLLBACK");

            res.status(409).json({
                success: false,
                message: "A professional account already exists with this email or mobile number.",
            });
            return;
        }

        const acceptedAt = new Date().toISOString();

        const legalAcceptance = {
            termsAccepted: true,
            termsDocumentId: legal.termsDocumentId,
            termsVersion: legal.termsVersion,
            termsTitle: termsPolicy.title,
            termsAcceptedAt: acceptedAt,
            privacyAccepted: true,
            privacyDocumentId: legal.privacyDocumentId,
            privacyVersion: legal.privacyVersion,
            privacyTitle: privacyPolicy.title,
            privacyAcceptedAt: acceptedAt,
            acceptedAt,
        };

        const professionalResult = await client.query(
            `INSERT INTO professionals (
                full_name,
                mobile,
                email,
                city,
                state,
                category,
                application_data,
                legal_acceptance,
                services,
                experience,
                work_type,
                working_days,
                service_area,
                status,
                submitted_at,
                created_at,
                updated_at
             )
             VALUES (
                $1, $2, $3, $4, $5, $6,
                $7::jsonb, $8::jsonb, $9::jsonb,
                $10, $11, $12::jsonb, $13,
                'Pending', NOW(), NOW(), NOW()
             )
             RETURNING id, full_name, mobile, email, city, state, category, status, submitted_at`,
            [
                fullName,
                mobile,
                email,
                city,
                state,
                category,
                JSON.stringify(applicationData),
                JSON.stringify(legalAcceptance),
                JSON.stringify(services),
                experience,
                workType,
                JSON.stringify(workingDays),
                serviceArea,
            ]
        );

        const professional = professionalResult.rows[0];
        const professionalCode = `PRO-${professional.id}`;

        await client.query(
            `UPDATE professionals
             SET professional_code = $1, updated_at = NOW()
             WHERE id = $2`,
            [professionalCode, professional.id]
        );

        await client.query(
            `INSERT INTO professional_auth (
                professional_id,
                password_hash,
                created_at,
                updated_at
             )
             VALUES ($1, $2, NOW(), NOW())`,
            [professional.id, passwordHash]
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
                acceptance_method: "Professional registration",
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
                    'Professional', $1, $2, $3, $4, $5, $6,
                    NULL, $7, NULL, 'Pending', NOW(), NOW()
                 )`,
                [
                    String(professional.id),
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

        res.status(201).json({
            success: true,
            message: "Professional application submitted successfully. Your application is pending admin review.",
            professional: {
                id: professional.id,
                professionalCode,
                fullName: professional.full_name,
                mobile: professional.mobile,
                email: professional.email,
                city: professional.city,
                state: professional.state,
                category: professional.category,
                status: professional.status,
                submittedAt: professional.submitted_at,
            },
        });
    } catch (error) {
        if (client) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error("Professional registration rollback error:", rollbackError);
            }
        }

        const pgError = error as { code?: string };

        if (pgError.code === "23505") {
            res.status(409).json({
                success: false,
                message: "A professional account already exists with this email or mobile number.",
            });
            return;
        }

        console.error("Professional registration error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to submit your professional application. Please try again.",
        });
    } finally {
        client?.release();
    }
});

export default router;
