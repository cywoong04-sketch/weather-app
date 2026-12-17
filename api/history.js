import fs from "node:fs";
import path from "node:path";

const DB_PATH = path.join("/tmp", "weather-db.json");

export default function handler(req, res) {
  try {
    if (!fs.existsSync(DB_PATH)) {
      return res.status(200).json({ ok: true, items: [] });
    }
    const db = JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
    const items = Object.entries(db.records || {})
      .map(([key, rec]) => ({
        key,
        displayName: rec.displayName,
        fetchedAt: rec.fetchedAt,
        temp: rec.weather?.current?.temperature_2m,
      }))
      .sort((a, b) => new Date(b.fetchedAt) - new Date(a.fetchedAt));

    return res.status(200).json({ ok: true, items });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
