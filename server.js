import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { openDb, getTopScores, insertScore } from "./db.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DB_PATH || "./data/highscores.sqlite";

const app = express();
app.use(express.json({ limit: "20kb" }));


app.use(express.static(path.join(__dirname, "public")));

const db = openDb(DB_PATH);

function isValidName(name) {
    return (
        typeof name === "string" &&
        name.trim().length >= 1 &&
        name.trim().length <= 12 &&
        /^[a-zA-Z0-9 _-]+$/.test(name.trim())
    );
}

function isValidScore(score) {
    return Number.isInteger(score) && score >= 0 && score <= 1_000_000_000;
}

app.get("/api/highscores", async (req, res) => {
    try {
        const rows = await getTopScores(db, 10);
        res.json({ ok: true, highscores: rows });
    } catch (e) {
        res.status(500).json({ ok: false, error: "DB_READ_FAILED" });
    }
});

app.post("/api/highscores", async (req, res) => {
    try {
        const { name, score } = req.body || {};
        const trimmedName = typeof name === "string" ? name.trim() : "";

        if (!isValidName(trimmedName) || !isValidScore(score)) {
            return res.status(400).json({
                ok: false,
                error: "VALIDATION_ERROR",
                details: {
                    name: "1..12 chars, letters/digits/space/_/- only",
                    score: "integer 0..1_000_000_000"
                }
            });
        }

        await insertScore(db, { name: trimmedName, score });
        const highscores = await getTopScores(db, 10);
        res.json({ ok: true, highscores });
    } catch (e) {
        res.status(500).json({ ok: false, error: "DB_WRITE_FAILED" });
    }
});

app.listen(PORT, () => {
    console.log(`Server running: http://localhost:${PORT}`);
    console.log(`DB_PATH = ${DB_PATH}`);
});
