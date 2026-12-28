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
      current_database() AS database,
      inet_server_addr()::text AS server_address,
      (SELECT COUNT(*) FROM policy_documents) AS policy_documents,
      (SELECT COUNT(*) FROM policy_document_versions) AS published_versions
  `);

  console.log(result.rows[0]);
} catch (error) {
  console.log("Database check failed:", error.message);
} finally {
  await pool.end();
}
