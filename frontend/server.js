
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distPath = path.join(__dirname, "dist");

// Serve the compiled Vite frontend.
app.use(express.static(distPath));

// React Router fallback for routes such as /services,
// /marketplace, /profile and /admin.
app.use((req, res, next) => {
    if (req.method !== "GET") {
        return next();
    }

    res.sendFile(path.join(distPath, "index.html"), (error) => {
        if (error) {
            next(error);
        }
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Need One Service running on port ${PORT}`);
});
