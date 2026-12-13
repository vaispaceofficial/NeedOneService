
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distPath = path.join(__dirname, "dist");
const indexPath = path.join(distPath, "index.html");

if (!fs.existsSync(indexPath)) {
    console.error("Frontend build not found. Run npm run build first.");
    process.exit(1);
}

// Serve the React/Vite production files
app.use(express.static(distPath));

// Support React Router routes and page refreshes
app.get("/{*splat}", (req, res) => {
    res.sendFile(indexPath);
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Need One Service running on port ${PORT}`);
});
