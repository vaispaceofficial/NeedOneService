
import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../config/database.js";
import {
    studentAuth,
    createStudentToken,
    setStudentCookie,
    clearStudentCookie,
} from "../middleware/studentAuth.js";

const router = Router();

const validStatuses = [
    "Pending Review",
    "Approved",
    "Rejected",
    "Suspended",
];

let tablesReady: Promise<void> | null = null;

// ================================================
// DATABASE MIGRATIONS
// ================================================

async function ensureStudentTables(): Promise<void> {
    if (!tablesReady) {
        tablesReady = (async () => {
            await pool.query(`
                ALTER TABLE students
                ADD COLUMN IF NOT EXISTS password_hash TEXT
            `);

            await pool.query(`
                CREATE TABLE IF NOT EXISTS internship_applications (
                    id BIGSERIAL PRIMARY KEY,
                    student_id BIGINT NOT NULL
                        REFERENCES students(id) ON DELETE CASCADE,
                    internship_id BIGINT NOT NULL
                        REFERENCES internships(id) ON DELETE CASCADE,
                    status VARCHAR(30) NOT NULL DEFAULT 'Submitted',
                    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    CONSTRAINT internship_applications_status_check
                        CHECK (status IN (
                            'Submitted',
                            'Under Review',
                            'Shortlisted',
                            'Rejected',
                            'Selected',
                            'Withdrawn'
                        )),
                    CONSTRAINT unique_student_internship
                        UNIQUE (student_id, internship_id)
                )
            `);

            await pool.query(`
                CREATE INDEX IF NOT EXISTS
                idx_internship_applications_student
                ON internship_applications(student_id)
            `);

            await pool.query(`
                CREATE INDEX IF NOT EXISTS
                idx_internship_applications_internship
                ON internship_applications(internship_id)
            `);
        })().catch((error) => {
            tablesReady = null;
            throw error;
        });
    }

    await tablesReady;
}

// ================================================
// HELPERS
// ================================================

const getString = (value: unknown): string =>
    typeof value === "string" ? value.trim() : "";

const getOptionalString = (value: unknown): string | null =>
    getString(value) || null;

const getStringArray = (value: unknown): string[] => {
    if (Array.isArray(value)) {
        return value
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean);
    }

    if (typeof value === "string" && value.trim()) {
        return value
            .split(/[,;\n]/)
            .map((item) => item.trim())
            .filter(Boolean);
    }

    return [];
};

const isValidMobile = (mobile: string): boolean =>
    /^[6-9]\d{9}$/.test(mobile);

const isValidEmail = (email: string): boolean =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const isValidId = (id: string): boolean =>
    /^\d+$/.test(id) && Number(id) > 0;

const getLegalAcceptance = (body: Record<string, unknown>) => {
    const legal =
        body.legalAcceptance &&
        typeof body.legalAcceptance === "object" &&
        !Array.isArray(body.legalAcceptance)
            ? body.legalAcceptance as Record<string, unknown>
            : {};

    return {
        termsAccepted:
            body.termsAccepted === true ||
            legal.termsAccepted === true,
        privacyAccepted:
            body.privacyAccepted === true ||
            legal.privacyAccepted === true,
        acceptedAt:
            getOptionalString(legal.acceptedAt) ||
            new Date().toISOString(),
        acceptedPolicyVersions:
            body.acceptedPolicyVersions ?? null,
        legalAcceptance: body.legalAcceptance ?? null,
    };
};

// Never store password or confirmPassword here.
const buildApplicationData = (
    body: Record<string, unknown>
) => ({
    fullName: getString(body.fullName),
    mobile: getString(body.mobile),
    whatsapp: getOptionalString(body.whatsapp),
    email: getString(body.email).toLowerCase(),
    dob: getOptionalString(body.dob),
    gender: getOptionalString(body.gender),

    address: getOptionalString(body.address),
    city: getOptionalString(body.city),
    state: getOptionalString(body.state),
    pincode: getOptionalString(body.pincode),

    educationLevel: getOptionalString(body.educationLevel),
    course: getOptionalString(body.course),
    institution: getOptionalString(body.institution),
    specialization: getOptionalString(body.specialization),
    graduationYear: getOptionalString(body.graduationYear),

    skills: getOptionalString(body.skills),
    experienceLevel: getOptionalString(body.experienceLevel),
    interestedAreas: getOptionalString(body.interestedAreas),

    learningFormat: getOptionalString(body.learningFormat),
    preferredMode: getOptionalString(body.preferredMode),
    preferredDays: getStringArray(body.preferredDays),
    preferredTime: getOptionalString(body.preferredTime),
    availability: getOptionalString(body.availability),
    learningGoals: getStringArray(body.learningGoals),
    careerGoal: getOptionalString(body.careerGoal),
    certificationInterest:
        getOptionalString(body.certificationInterest),

    profilePhotoName:
        getOptionalString(body.profilePhotoName),
    educationProofName:
        getOptionalString(body.educationProofName),
});

const sendStudentResponse = (
    student: Record<string, any>,
    res: Response,
    statusCode = 200
) => {
    const applicationData =
        student.application_data &&
        typeof student.application_data === "object"
            ? student.application_data as Record<string, unknown>
            : {};

    const status = String(student.status || "Pending Review");

    res.status(statusCode).json({
        success: true,
        student: {
            ...applicationData,
            id: student.id,
            studentId: student.id,
            fullName:
                student.full_name ||
                applicationData.fullName ||
                "",
            mobile:
                student.mobile ||
                applicationData.mobile ||
                "",
            email:
                student.email ||
                applicationData.email ||
                "",
            status,
            applicationStatus: status,
            submittedAt: student.submitted_at,
            createdAt: student.created_at,
            updatedAt: student.updated_at,
        },
    });
};

const getStudentById = async (id: string) => {
    const result = await pool.query(
        `SELECT
            id, full_name, mobile, email, status,
            application_data, submitted_at, created_at, updated_at
         FROM students
         WHERE id = $1
         LIMIT 1`,
        [id]
    );

    return result.rows[0] || null;
};

// ================================================
// REGISTER STUDENT
// POST /api/students/register
// ================================================

router.post("/register", async (req: Request, res: Response) => {
    try {
        await ensureStudentTables();

        const body = req.body as Record<string, unknown>;
        const applicationData = buildApplicationData(body);

        const { fullName, mobile, email } = applicationData;

        const password = getString(body.password);
        const confirmPassword = getString(body.confirmPassword);

        if (!fullName || !mobile || !email) {
            res.status(400).json({
                success: false,
                message: "Name, mobile and email are required.",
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

        if (fullName.length > 150 || email.length > 255) {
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

        const legalAcceptance = getLegalAcceptance(body);

        if (
            !legalAcceptance.termsAccepted ||
            !legalAcceptance.privacyAccepted
        ) {
            res.status(400).json({
                success: false,
                message:
                    "Terms & Conditions and Privacy Policy acceptance are required.",
            });
            return;
        }

        const duplicate = await pool.query(
            `SELECT id
             FROM students
             WHERE LOWER(email) = LOWER($1)
                OR mobile = $2
             LIMIT 1`,
            [email, mobile]
        );

        if (duplicate.rows.length > 0) {
            res.status(409).json({
                success: false,
                message:
                    "A student registration already exists with this email or mobile number.",
            });
            return;
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `INSERT INTO students (
                full_name,
                mobile,
                email,
                status,
                application_data,
                legal_acceptance,
                profile_photo_name,
                education_proof_name,
                password_hash,
                submitted_at,
                created_at,
                updated_at
            )
            VALUES (
                $1, $2, $3, 'Pending Review',
                $4::jsonb, $5::jsonb, $6, $7,
                $8, NOW(), NOW(), NOW()
            )
            RETURNING
                id, full_name, mobile, email, status,
                application_data, submitted_at, created_at, updated_at`,
            [
                fullName,
                mobile,
                email,
                JSON.stringify(applicationData),
                JSON.stringify(legalAcceptance),
                applicationData.profilePhotoName,
                applicationData.educationProofName,
                passwordHash,
            ]
        );

        const student = result.rows[0];

        const token = createStudentToken(student.id);
        setStudentCookie(res, token);

        sendStudentResponse(student, res, 201);
    } catch (error) {
        console.error("Student registration error:", error);

        const pgError = error as { code?: string };

        if (pgError.code === "23505") {
            res.status(409).json({
                success: false,
                message:
                    "A student registration already exists with these details.",
            });
            return;
        }

        res.status(500).json({
            success: false,
            message: "Unable to submit student registration.",
        });
    }
});

// ================================================
// STUDENT LOGIN
// POST /api/students/auth/login
// ================================================

router.post("/auth/login", async (req: Request, res: Response) => {
    try {
        await ensureStudentTables();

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
                id, full_name, mobile, email, status,
                application_data, password_hash,
                submitted_at, created_at, updated_at
             FROM students
             WHERE LOWER(email) = LOWER($1)
                OR mobile = $1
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

        const student = result.rows[0];

        if (!student.password_hash) {
            res.status(401).json({
                success: false,
                message:
                    "This account does not have a password yet. Please contact support.",
            });
            return;
        }

        const passwordMatches = await bcrypt.compare(
            password,
            student.password_hash
        );

        if (!passwordMatches) {
            res.status(401).json({
                success: false,
                message: "Invalid email/mobile or password.",
            });
            return;
        }

        if (student.status === "Rejected" ||
            student.status === "Suspended") {
            res.status(403).json({
                success: false,
                message:
                    `Your student account is ${student.status.toLowerCase()}. Please contact support.`,
            });
            return;
        }

        const token = createStudentToken(student.id);
        setStudentCookie(res, token);

        delete student.password_hash;

        sendStudentResponse(student, res);
    } catch (error) {
        console.error("Student login error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to sign in. Please try again.",
        });
    }
});

// ================================================
// VERIFY STUDENT SESSION
// GET /api/students/auth/me
// ================================================

router.get(
    "/auth/me",
    studentAuth,
    async (req: Request, res: Response) => {
        try {
            await ensureStudentTables();

            const student = await getStudentById(req.student!.id);

            if (!student) {
                clearStudentCookie(res);

                res.status(401).json({
                    success: false,
                    message: "Student account not found.",
                });
                return;
            }

            if (
                student.status === "Rejected" ||
                student.status === "Suspended"
            ) {
                clearStudentCookie(res);

                res.status(403).json({
                    success: false,
                    message: "Your student account is not active.",
                });
                return;
            }

            sendStudentResponse(student, res);
        } catch (error) {
            console.error("Student session verification error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to verify student session.",
            });
        }
    }
);

// ================================================
// STUDENT LOGOUT
// POST /api/students/auth/logout
// ================================================

router.post("/auth/logout", (_req: Request, res: Response) => {
    clearStudentCookie(res);

    res.json({
        success: true,
        message: "Student signed out successfully.",
    });
});

// ================================================
// STUDENT API HEALTH
// GET /api/students/health
// ================================================

router.get("/health", async (_req: Request, res: Response) => {
    try {
        await pool.query("SELECT 1");

        res.json({
            success: true,
            message: "Student API is connected to PostgreSQL.",
        });
    } catch (error) {
        console.error("Student API health error:", error);

        res.status(500).json({
            success: false,
            message: "Student API database connection failed.",
        });
    }
});

// ================================================
// GET OWN STUDENT PROFILE
// GET /api/students/me
// ================================================

router.get(
    "/me",
    studentAuth,
    async (req: Request, res: Response) => {
        try {
            await ensureStudentTables();

            const student = await getStudentById(req.student!.id);

            if (!student) {
                res.status(404).json({
                    success: false,
                    message: "Student application was not found.",
                });
                return;
            }

            sendStudentResponse(student, res);
        } catch (error) {
            console.error("Student profile retrieval error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to retrieve student profile.",
            });
        }
    }
);

// ================================================
// UPDATE OWN STUDENT PROFILE
// PUT /api/students/me
// ================================================

router.put(
    "/me",
    studentAuth,
    async (req: Request, res: Response) => {
        try {
            await ensureStudentTables();

            const id = req.student!.id;
            const current = await getStudentById(id);

            if (!current) {
                res.status(404).json({
                    success: false,
                    message: "Student application was not found.",
                });
                return;
            }

            const currentData =
                current.application_data &&
                typeof current.application_data === "object"
                    ? current.application_data as Record<string, unknown>
                    : {};

            const body = req.body as Record<string, unknown>;

            const allowedFields = [
                "fullName", "mobile", "whatsapp", "email",
                "dob", "gender", "address", "city", "state", "pincode",
                "educationLevel", "course", "institution", "specialization",
                "currentYear", "graduationYear", "studentId",
                "skills", "experienceLevel", "interestedAreas",
                "preferredLanguage", "learningFormat", "preferredMode",
                "learningMode", "preferredDays", "preferredTime",
                "availability", "learningGoals", "weeklyHours",
                "careerGoal", "certificationInterest", "additionalDetails",
            ];

            const updatedData: Record<string, unknown> = {
                ...currentData,
            };

            for (const key of allowedFields) {
                if (!Object.prototype.hasOwnProperty.call(body, key)) {
                    continue;
                }

                if (["preferredDays", "learningGoals"].includes(key)) {
                    updatedData[key] = getStringArray(body[key]);
                } else if (
                    ["skills", "interestedAreas"].includes(key)
                ) {
                    updatedData[key] = Array.isArray(body[key])
                        ? getStringArray(body[key]).join(", ")
                        : getString(body[key]);
                } else {
                    updatedData[key] = getString(body[key]);
                }
            }

            const fullName = getString(
                updatedData.fullName || current.full_name
            );
            const mobile = getString(
                updatedData.mobile || current.mobile
            );
            const email = getString(
                updatedData.email || current.email
            ).toLowerCase();

            if (!fullName || !mobile || !email) {
                res.status(400).json({
                    success: false,
                    message: "Name, mobile and email cannot be empty.",
                });
                return;
            }

            if (
                !isValidMobile(mobile) ||
                !isValidEmail(email)
            ) {
                res.status(400).json({
                    success: false,
                    message:
                        "Enter a valid mobile number and email address.",
                });
                return;
            }

            if (fullName.length > 150 || email.length > 255) {
                res.status(400).json({
                    success: false,
                    message: "One or more profile fields are too long.",
                });
                return;
            }

            const duplicate = await pool.query(
                `SELECT id
                 FROM students
                 WHERE id <> $1
                   AND (
                       LOWER(email) = LOWER($2)
                       OR mobile = $3
                   )
                 LIMIT 1`,
                [id, email, mobile]
            );

            if (duplicate.rows.length > 0) {
                res.status(409).json({
                    success: false,
                    message:
                        "That email or mobile number is already registered.",
                });
                return;
            }

            updatedData.fullName = fullName;
            updatedData.mobile = mobile;
            updatedData.email = email;

            const result = await pool.query(
                `UPDATE students
                 SET
                    full_name = $1,
                    mobile = $2,
                    email = $3,
                    application_data = $4::jsonb,
                    updated_at = NOW()
                 WHERE id = $5
                 RETURNING
                    id, full_name, mobile, email, status,
                    application_data, submitted_at,
                    created_at, updated_at`,
                [
                    fullName,
                    mobile,
                    email,
                    JSON.stringify(updatedData),
                    id,
                ]
            );

            sendStudentResponse(result.rows[0], res);
        } catch (error) {
            console.error("Student profile update error:", error);

            const pgError = error as { code?: string };

            if (pgError.code === "23505") {
                res.status(409).json({
                    success: false,
                    message:
                        "That email or mobile number is already registered.",
                });
                return;
            }

            res.status(500).json({
                success: false,
                message: "Unable to save student profile changes.",
            });
        }
    }
);

// ================================================
// GET PUBLISHED INTERNSHIPS
// GET /api/students/internships
// ================================================

router.get(
    "/internships",
    studentAuth,
    async (req: Request, res: Response) => {
        try {
            await ensureStudentTables();

            const student = await getStudentById(req.student!.id);

            if (!student) {
                res.status(404).json({
                    success: false,
                    message: "Student account not found.",
                });
                return;
            }

            const result = await pool.query(
                `SELECT
                    i.id,
                    i.status,
                    i.details,
                    i.created_at,
                    i.updated_at,
                    ia.status AS application_status,
                    ia.applied_at,
                    EXISTS (
                        SELECT 1
                        FROM internship_applications existing
                        WHERE existing.student_id = $1
                          AND existing.internship_id = i.id
                    ) AS has_applied
                 FROM internships i
                 LEFT JOIN internship_applications ia
                    ON ia.internship_id = i.id
                   AND ia.student_id = $1
                 WHERE i.status = 'Published'
                 ORDER BY i.created_at DESC`,
                [req.student!.id]
            );

            const internships = result.rows.map((row) => ({
                ...(row.details || {}),
                id: row.id,
                status: row.status,
                createdAt: row.created_at,
                updatedAt: row.updated_at,
                hasApplied: row.has_applied,
                applicationStatus: row.application_status || null,
                appliedAt: row.applied_at || null,
            }));

            res.json({
                success: true,
                internships,
            });
        } catch (error) {
            console.error("Fetch student internships error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to fetch published internships.",
            });
        }
    }
);

// ================================================
// APPLY FOR INTERNSHIP
// POST /api/students/internships/:id/apply
// ================================================

router.post(
    "/internships/:id/apply",
    studentAuth,
    async (req: Request, res: Response) => {
        const client = await pool.connect();

        try {
            await ensureStudentTables();

            const internshipId = String(req.params.id);

            if (!isValidId(internshipId)) {
                res.status(400).json({
                    success: false,
                    message: "Invalid internship ID.",
                });
                return;
            }

            await client.query("BEGIN");

            const studentResult = await client.query(
                `SELECT id, status
                 FROM students
                 WHERE id = $1
                 FOR UPDATE`,
                [req.student!.id]
            );

            if (studentResult.rows.length === 0) {
                await client.query("ROLLBACK");

                res.status(404).json({
                    success: false,
                    message: "Student account not found.",
                });
                return;
            }

            const student = studentResult.rows[0];

            if (student.status !== "Approved") {
                await client.query("ROLLBACK");

                res.status(403).json({
                    success: false,
                    message:
                        "Your student application must be approved before you can apply for internships.",
                    studentStatus: student.status,
                });
                return;
            }

            const internshipResult = await client.query(
                `SELECT id, status, details
                 FROM internships
                 WHERE id = $1
                 FOR UPDATE`,
                [internshipId]
            );

            if (internshipResult.rows.length === 0) {
                await client.query("ROLLBACK");

                res.status(404).json({
                    success: false,
                    message: "Internship not found.",
                });
                return;
            }

            const internship = internshipResult.rows[0];
            const details = internship.details || {};

            if (internship.status !== "Published") {
                await client.query("ROLLBACK");

                res.status(400).json({
                    success: false,
                    message:
                        "Applications are available only for published internships.",
                });
                return;
            }

            const deadline = details.deadline
                ? new Date(details.deadline)
                : null;

            if (
                deadline &&
                !Number.isNaN(deadline.getTime()) &&
                deadline.getTime() < Date.now()
            ) {
                await client.query("ROLLBACK");

                res.status(400).json({
                    success: false,
                    message: "The application deadline has passed.",
                });
                return;
            }

            const existing = await client.query(
                `SELECT id, status
                 FROM internship_applications
                 WHERE student_id = $1
                   AND internship_id = $2
                 LIMIT 1`,
                [req.student!.id, internshipId]
            );

            if (existing.rows.length > 0) {
                await client.query("ROLLBACK");

                res.status(409).json({
                    success: false,
                    message:
                        "You have already applied for this internship.",
                    application: existing.rows[0],
                });
                return;
            }

            const vacancies = Number(details.vacancies);

            if (Number.isFinite(vacancies) && vacancies > 0) {
                const countResult = await client.query(
                    `SELECT COUNT(*) AS total
                     FROM internship_applications
                     WHERE internship_id = $1
                       AND status <> 'Withdrawn'`,
                    [internshipId]
                );

                if (Number(countResult.rows[0].total) >= vacancies) {
                    await client.query("ROLLBACK");

                    res.status(409).json({
                        success: false,
                        message:
                            "Applications for this internship have reached the available vacancy limit.",
                    });
                    return;
                }
            }

            const applicationResult = await client.query(
                `INSERT INTO internship_applications (
                    student_id,
                    internship_id,
                    status
                 )
                 VALUES ($1, $2, 'Submitted')
                 RETURNING
                    id, student_id, internship_id,
                    status, applied_at`,
                [req.student!.id, internshipId]
            );

            await client.query("COMMIT");

            res.status(201).json({
                success: true,
                message: "Internship application submitted successfully.",
                application: applicationResult.rows[0],
            });
        } catch (error) {
            await client.query("ROLLBACK").catch(() => undefined);

            const pgError = error as { code?: string };

            if (pgError.code === "23505") {
                res.status(409).json({
                    success: false,
                    message:
                        "You have already applied for this internship.",
                });
                return;
            }

            console.error("Internship application error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to submit internship application.",
            });
        } finally {
            client.release();
        }
    }
);

export default router;
