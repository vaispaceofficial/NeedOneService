import dotenv from "dotenv";
import pg from "pg";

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
  const result = await pool.query(`
    SELECT
      partner_type,
      document_type,
      title,
      status,
      current_version,
      updated_at
    FROM policy_documents
    ORDER BY partner_type, document_type
  `);

  console.table(result.rows);
} catch (error) {
  console.log(error.message);
} finally {
  await pool.end();
}
