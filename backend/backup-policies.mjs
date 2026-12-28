import dotenv from "dotenv";
import pg from "pg";
import { writeFile } from "node:fs/promises";

dotenv.config();

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
    ? { rejectUnauthorized: false }
    : undefined
});

try {
  const documents = await pool.query(`
    SELECT *
    FROM policy_documents
    ORDER BY partner_type, document_type
  `);

  const versions = await pool.query(`
    SELECT
      v.id,
      v.policy_document_id,
      d.partner_type,
      d.document_type,
      v.version_number,
      v.title,
      v.content,
      v.published_at
    FROM policy_document_versions v
    JOIN policy_documents d ON d.id = v.policy_document_id
    ORDER BY d.partner_type, d.document_type, v.version_number
  `);

  const backup = {
    exportedAt: new Date().toISOString(),
    currentDocuments: documents.rows,
    publishedVersions: versions.rows
  };

  const path = "D:/OneService/policy-documents-backup.json";

  await writeFile(path, JSON.stringify(backup, null, 2), "utf8");

  console.log("Backup created successfully.");
  console.log("File:", path);
  console.log("Current documents:", documents.rowCount);
  console.log("Published versions:", versions.rowCount);
} catch (error) {
  console.error("Backup failed:", error.message);
} finally {
  await pool.end();
}
