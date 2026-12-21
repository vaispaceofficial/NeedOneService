
import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const require = createRequire(import.meta.url);

// Load the backend's local environment file for local testing.
// Hostinger will provide environment variables through its settings.
const dotenv = require("./backend/node_modules/dotenv");

dotenv.config({
    path: path.join(__dirname, "backend", ".env"),
});

// Load the compiled CommonJS backend.
const backendModule = require("./backend/dist/server.js");
const backendApp = backendModule.default;

if (typeof backendApp !== "function") {
    console.error("Backend Express app was not exported correctly.");
    process.exit(1);
}

const app = express();

const distPath = path.join(__dirname, "frontend", "dist");
const indexPath = path.join(distPath, "index.html");

if (!fs.existsSync(indexPath)) {
    console.error("Frontend build not found. Run npm run build first.");
    process.exit(1);
}

// Mount backend API.
app.use(backendApp);

// Handle unknown API endpoints.
app.use("/api", (_req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found",
    });
});

// Serve frontend assets.
app.use(express.static(distPath));

// React Router fallback.
app.get("/{*splat}", (_req, res) => {
    res.sendFile(indexPath);
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Need One Service running on port ${PORT}`);
});
