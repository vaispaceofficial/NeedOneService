
import { Router, type Request, type Response } from "express";
import { pool } from "../config/database.js";

const router = Router();

type InternshipStatus = "Draft" | "Published" | "Closed";

interface InternshipRow {
    id: number | string;
    status: InternshipStatus;
    details: Record<string, unknown>;
    created_at: Date | string;
    updated_at: Date | string;
}

const VALID_STATUSES: InternshipStatus[] = [
    "Draft",
    "Published",
    "Closed",
];

// ================================================
// DATABASE TABLE INITIALIZATION
// ================================================

let tableReady: Promise<void> | null = null;

const ensureInternshipsTable = async (): Promise<void> => {
    if (!tableReady) {
        tableReady = (async () => {
            await pool.query(`
                CREATE TABLE IF NOT EXISTS internships (
                    id BIGSERIAL PRIMARY KEY,
                    status VARCHAR(20) NOT NULL DEFAULT 'Draft',
                    details JSONB NOT NULL DEFAULT '{}'::jsonb,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

                    CONSTRAINT internships_status_check
                    CHECK (status IN ('Draft', 'Published', 'Closed'))
                );
            `);

            await pool.query(`
                CREATE INDEX IF NOT EXISTS
                idx_internships_status
                ON internships(status);
            `);

            await pool.query(`
                CREATE INDEX IF NOT EXISTS
                idx_internships_created_at
                ON internships(created_at DESC);
            `);
        })().catch((error) => {
            tableReady = null;
            throw error;
        });
    }

    await tableReady;
};

// ================================================
// REQUEST HELPERS
// ================================================

const isObject = (
    value: unknown
): value is Record<string, unknown> => {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
};

const getId = (value: unknown): number | null => {
    if (typeof value !== "string" || value.trim() === "") {
        return null;
    }

    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return null;
    }

    return id;
};

const getStatus = (
    value: unknown
): InternshipStatus | null => {
    if (
        typeof value === "string" &&
        VALID_STATUSES.includes(value as InternshipStatus)
    ) {
        return value as InternshipStatus;
    }

    return null;
};

// ================================================
// URL NORMALIZATION
// ================================================

const normalizeUrl = (value: unknown): string => {
    if (typeof value !== "string") {
        return "";
    }

    const trimmed = value.trim();

    if (!trimmed) {
        return "";
    }

    // Convert Markdown links:
    // [https://example.com](https://example.com)
    // into:
    // https://example.com

    const markdownMatch = trimmed.match(
        /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/
    );

    if (markdownMatch) {
        return markdownMatch[2].trim();
    }

    return trimmed;
};

// ================================================
// NORMALIZE FRONTEND AND DATABASE FIELD NAMES
// ================================================

const normalizeDetails = (
    body: Record<string, unknown>
): Record<string, unknown> => {
    const details = { ...body };

    // Database-controlled properties
    delete details.id;
    delete details.status;
    delete details.created_at;
    delete details.updated_at;
    delete details.createdAt;
    delete details.updatedAt;

    const aliases: Record<string, string[]> = {
        title: [
            "title",
            "internshipTitle",
            "position",
            "role",
            "jobTitle",
        ],

        company: [
            "company",
            "companyName",
            "company_name",
            "organization",
            "organizationName",
        ],

        domain: [
            "domain",
            "internshipDomain",
            "category",
            "field",
        ],

        description: [
            "description",
            "jobDescription",
            "internshipDescription",
            "about",
        ],

        applicationUrl: [
            "applicationUrl",
            "application_url",
            "applicationLink",
            "applyUrl",
            "externalUrl",
        ],

        location: [
            "location",
            "workLocation",
            "jobLocation",
        ],

        deadline: [
            "deadline",
            "applicationDeadline",
            "lastDate",
        ],

        duration: [
            "duration",
            "internshipDuration",
        ],

        stipend: [
            "stipend",
            "salary",
            "monthlyStipend",
        ],

        vacancies: [
            "vacancies",
            "openings",
            "numberOfVacancies",
            "positions",
        ],
    };

    // Map alternate field names to canonical field names.
    for (const [canonical, possibleNames] of Object.entries(aliases)) {
        const matchingKey = possibleNames.find((key) => {
            const value = details[key];

            return (
                value !== undefined &&
                value !== null &&
                String(value).trim() !== ""
            );
        });

        if (matchingKey) {
            details[canonical] = details[matchingKey];
        }
    }

    // Normalize application URL.
    if (details.applicationUrl !== undefined) {
        details.applicationUrl = normalizeUrl(
            details.applicationUrl
        );
    }

    // Normalize company name.
    if (details.company !== undefined) {
        details.company = String(details.company).trim();
    }

    // Normalize text fields.
    if (details.title !== undefined) {
        details.title = String(details.title).trim();
    }

    if (details.domain !== undefined) {
        details.domain = String(details.domain).trim();
    }

    if (details.description !== undefined) {
        details.description = String(details.description).trim();
    }

    return details;
};

// ================================================
// PUBLISH VALIDATION
// ================================================

const validateForPublishing = (
    details: Record<string, unknown>
): string[] => {
    const requiredFields = [
        "title",
        "company",
        "domain",
        "description",
        "applicationUrl",
    ];

    return requiredFields.filter((field) => {
        const value = details[field];

        return (
            value === undefined ||
            value === null ||
            String(value).trim() === ""
        );
    });
};

// ================================================
// RESPONSE FORMAT
// ================================================

const buildInternshipResponse = (row: InternshipRow) => {
    const normalizedDetails = normalizeDetails(row.details);

    return {
        ...normalizedDetails,
        id: row.id,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
};

// ================================================
// GET ALL INTERNSHIPS
// GET /api/admin/internships
// ================================================

router.get(
    "/",
    async (_req: Request, res: Response): Promise<void> => {
        try {
            await ensureInternshipsTable();

            const result = await pool.query<InternshipRow>(`
                SELECT
                    id,
                    status,
                    details,
                    created_at,
                    updated_at
                FROM internships
                ORDER BY created_at DESC;
            `);

            res.status(200).json({
                success: true,
                count: result.rows.length,
                internships: result.rows.map(
                    buildInternshipResponse
                ),
            });
        } catch (error) {
            console.error("Failed to fetch internships:", error);

            res.status(500).json({
                success: false,
                message: "Failed to fetch internship records.",
            });
        }
    }
);

// ================================================
// GET SINGLE INTERNSHIP
// GET /api/admin/internships/:id
// ================================================

router.get(
    "/:id",
    async (req: Request, res: Response): Promise<void> => {
        try {
            await ensureInternshipsTable();

            const id = getId(req.params.id);

            if (!id) {
                res.status(400).json({
                    success: false,
                    message: "Invalid internship ID.",
                });
                return;
            }

            const result = await pool.query<InternshipRow>(
                `
                SELECT
                    id,
                    status,
                    details,
                    created_at,
                    updated_at
                FROM internships
                WHERE id = $1;
                `,
                [id]
            );

            if (result.rows.length === 0) {
                res.status(404).json({
                    success: false,
                    message: "Internship not found.",
                });
                return;
            }

            res.status(200).json({
                success: true,
                internship: buildInternshipResponse(
                    result.rows[0]
                ),
            });
        } catch (error) {
            console.error("Failed to fetch internship:", error);

            res.status(500).json({
                success: false,
                message: "Failed to fetch internship.",
            });
        }
    }
);

// ================================================
// CREATE INTERNSHIP
// POST /api/admin/internships
// ================================================

router.post(
    "/",
    async (req: Request, res: Response): Promise<void> => {
        try {
            await ensureInternshipsTable();

            if (!isObject(req.body)) {
                res.status(400).json({
                    success: false,
                    message: "Invalid internship request body.",
                });
                return;
            }

            const details = normalizeDetails(req.body);

            const requestedStatus =
                req.body.status === undefined
                    ? "Draft"
                    : getStatus(req.body.status);

            if (!requestedStatus) {
                res.status(400).json({
                    success: false,
                    message: "Invalid internship status.",
                    allowedStatuses: VALID_STATUSES,
                });
                return;
            }

            // Drafts can be saved with incomplete details.
            // Published internships must be complete.

            if (requestedStatus === "Published") {
                const missingFields =
                    validateForPublishing(details);

                if (missingFields.length > 0) {
                    res.status(400).json({
                        success: false,
                        message:
                            "Complete all required fields before publishing.",
                        missingFields,
                        receivedFields: Object.keys(details),
                    });
                    return;
                }
            }

            const result = await pool.query<InternshipRow>(
                `
                INSERT INTO internships (
                    status,
                    details
                )
                VALUES ($1, $2::jsonb)
                RETURNING
                    id,
                    status,
                    details,
                    created_at,
                    updated_at;
                `,
                [
                    requestedStatus,
                    JSON.stringify(details),
                ]
            );

            res.status(201).json({
                success: true,
                message:
                    requestedStatus === "Published"
                        ? "Internship published successfully."
                        : "Internship saved successfully.",
                internship: buildInternshipResponse(
                    result.rows[0]
                ),
            });
        } catch (error) {
            console.error("Failed to create internship:", error);

            res.status(500).json({
                success: false,
                message: "Failed to create internship.",
            });
        }
    }
);

// ================================================
// UPDATE INTERNSHIP
// PATCH /api/admin/internships/:id
// ================================================

router.patch(
    "/:id",
    async (req: Request, res: Response): Promise<void> => {
        try {
            await ensureInternshipsTable();

            const id = getId(req.params.id);

            if (!id) {
                res.status(400).json({
                    success: false,
                    message: "Invalid internship ID.",
                });
                return;
            }

            if (!isObject(req.body)) {
                res.status(400).json({
                    success: false,
                    message: "Invalid update request body.",
                });
                return;
            }

            const incomingDetails =
                normalizeDetails(req.body);

            const statusProvided =
                Object.prototype.hasOwnProperty.call(
                    req.body,
                    "status"
                );

            const requestedStatus = statusProvided
                ? getStatus(req.body.status)
                : null;

            if (statusProvided && !requestedStatus) {
                res.status(400).json({
                    success: false,
                    message: "Invalid internship status.",
                    allowedStatuses: VALID_STATUSES,
                });
                return;
            }

            const existing = await pool.query<InternshipRow>(
                `
                SELECT
                    id,
                    status,
                    details,
                    created_at,
                    updated_at
                FROM internships
                WHERE id = $1;
                `,
                [id]
            );

            if (existing.rows.length === 0) {
                res.status(404).json({
                    success: false,
                    message: "Internship not found.",
                });
                return;
            }

            const current = existing.rows[0];

            // Normalize old database details before merging.
            const currentDetails =
                normalizeDetails(current.details);

            const mergedDetails = {
                ...currentDetails,
                ...incomingDetails,
            };

            const finalStatus =
                requestedStatus ?? current.status;

            if (finalStatus === "Published") {
                const missingFields =
                    validateForPublishing(mergedDetails);

                if (missingFields.length > 0) {
                    res.status(400).json({
                        success: false,
                        message:
                            "Complete all required fields before publishing.",
                        missingFields,
                        receivedFields: Object.keys(mergedDetails),
                    });
                    return;
                }
            }

            const result = await pool.query<InternshipRow>(
                `
                UPDATE internships
                SET
                    details = $2::jsonb,
                    status = $3,
                    updated_at = NOW()
                WHERE id = $1
                RETURNING
                    id,
                    status,
                    details,
                    created_at,
                    updated_at;
                `,
                [
                    id,
                    JSON.stringify(mergedDetails),
                    finalStatus,
                ]
            );

            res.status(200).json({
                success: true,
                message:
                    finalStatus === "Published"
                        ? "Internship published successfully."
                        : "Internship updated successfully.",
                internship: buildInternshipResponse(
                    result.rows[0]
                ),
            });
        } catch (error) {
            console.error("Failed to update internship:", error);

            res.status(500).json({
                success: false,
                message: "Failed to update internship.",
            });
        }
    }
);

// ================================================
// UPDATE INTERNSHIP STATUS
// PATCH /api/admin/internships/:id/status
// ================================================

router.patch(
    "/:id/status",
    async (req: Request, res: Response): Promise<void> => {
        try {
            await ensureInternshipsTable();

            const id = getId(req.params.id);
            const status = getStatus(req.body?.status);

            if (!id) {
                res.status(400).json({
                    success: false,
                    message: "Invalid internship ID.",
                });
                return;
            }

            if (!status) {
                res.status(400).json({
                    success: false,
                    message: "Invalid internship status.",
                    allowedStatuses: VALID_STATUSES,
                });
                return;
            }

            const existing = await pool.query<InternshipRow>(
                `
                SELECT
                    id,
                    status,
                    details,
                    created_at,
                    updated_at
                FROM internships
                WHERE id = $1;
                `,
                [id]
            );

            if (existing.rows.length === 0) {
                res.status(404).json({
                    success: false,
                    message: "Internship not found.",
                });
                return;
            }

            // Normalize the existing JSONB data.
            const details = normalizeDetails(
                existing.rows[0].details
            );

            if (status === "Published") {
                const missingFields =
                    validateForPublishing(details);

                if (missingFields.length > 0) {
                    res.status(400).json({
                        success: false,
                        message:
                            "Complete all required fields before publishing.",
                        missingFields,
                        receivedFields: Object.keys(details),
                    });
                    return;
                }
            }

            const result = await pool.query<InternshipRow>(
                `
                UPDATE internships
                SET
                    details = $2::jsonb,
                    status = $3,
                    updated_at = NOW()
                WHERE id = $1
                RETURNING
                    id,
                    status,
                    details,
                    created_at,
                    updated_at;
                `,
                [
                    id,
                    JSON.stringify(details),
                    status,
                ]
            );

            res.status(200).json({
                success: true,
                message: `Internship status changed to ${status}.`,
                internship: buildInternshipResponse(
                    result.rows[0]
                ),
            });
        } catch (error) {
            console.error(
                "Failed to update internship status:",
                error
            );

            res.status(500).json({
                success: false,
                message: "Failed to update internship status.",
            });
        }
    }
);

// ================================================
// DELETE INTERNSHIP
// DELETE /api/admin/internships/:id
// ================================================

router.delete(
    "/:id",
    async (req: Request, res: Response): Promise<void> => {
        try {
            await ensureInternshipsTable();

            const id = getId(req.params.id);

            if (!id) {
                res.status(400).json({
                    success: false,
                    message: "Invalid internship ID.",
                });
                return;
            }

            const result = await pool.query(
                `
                DELETE FROM internships
                WHERE id = $1
                RETURNING id;
                `,
                [id]
            );

            if (result.rows.length === 0) {
                res.status(404).json({
                    success: false,
                    message: "Internship not found.",
                });
                return;
            }

            res.status(200).json({
                success: true,
                message: "Internship deleted successfully.",
                id: result.rows[0].id,
            });
        } catch (error) {
            console.error("Failed to delete internship:", error);

            res.status(500).json({
                success: false,
                message: "Failed to delete internship.",
            });
        }
    }
);

export default router;
