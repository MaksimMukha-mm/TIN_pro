import sqlite3 from "sqlite3";
import fs from "fs";
import path from "path";

export function openDb(dbPath) {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const db = new sqlite3.Database(dbPath);

    db.serialize(() => {
        db.run(`
      CREATE TABLE IF NOT EXISTS highscores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        score INTEGER NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
    });

    return db;
}

export function getTopScores(db, limit = 10) {
    return new Promise((resolve, reject) => {
        db.all(
            `SELECT name, score, created_at FROM highscores ORDER BY score DESC, id ASC LIMIT ?`,
            [limit],
            (err, rows) => (err ? reject(err) : resolve(rows))
        );
    });
}

export function insertScore(db, { name, score }) {
    return new Promise((resolve, reject) => {
        db.run(
            `INSERT INTO highscores(name, score, created_at) VALUES(?, ?, datetime('now'))`,
            [name, score],
            function (err) {
                if (err) return reject(err);
                resolve({ id: this.lastID });
            }
        );
    });
}
