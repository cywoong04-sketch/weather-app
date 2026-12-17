import fs from "node:fs";
import path from "node:path";

const DB_PATH = path.join("/tmp", "weather-db.json");
const CACHE_TTL_MS = 10 * 60 * 1000;

function loadDb() {
  try {
    if (!fs.existsSync(DB_PATH)) return { records: {} };
    return JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
  } catch {
    return { records: {} };
  }
}

function saveDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf-8");
}

export default async function handler(req, res) {
  try {
    const { city, lat, lon, name, refresh } = req.query;
    const forceRefresh = refresh === "true";
    const db = loadDb();
    const cacheKey = city ? `city:${String(city).trim().toLowerCase()}` : `coords:${lat},${lon}`;

    if (!forceRefresh && db.records[cacheKey]) {
      const cached = db.records[cacheKey];
      const age = Date.now() - new Date(cached.fetchedAt).getTime();
      if (age < CACHE_TTL_MS) {
        return res.status(200).json({
          ok: true,
          source: "cache",
          fetchedAt: cached.fetchedAt,
          displayName: cached.displayName,
          weather: cached.weather,
        });
      }
    }

    let targetLat = lat;
    let targetLon = lon;
    let displayName = name || "현재 위치";

    if (city) {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(String(city).trim())}&count=1&language=ko&format=json`;
      const geoRes = await fetch(geoUrl);
      const geo = await geoRes.json();
      if (!geo.results || geo.results.length === 0) {
        return res.status(404).json({ ok: false, error: "도시를 찾을 수 없습니다." });
      }
      const place = geo.results[0];
      targetLat = place.latitude;
      targetLon = place.longitude;
      displayName = place.country ? `${place.name}, ${place.country}` : place.name;
    }

    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${targetLat}&longitude=${targetLon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
      `&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min` +
      `&timezone=auto&forecast_days=7`;

    const weatherRes = await fetch(weatherUrl);
    if (!weatherRes.ok) {
      return res.status(502).json({ ok: false, error: "날씨 API 응답 오류" });
    }
    const weatherData = await weatherRes.json();
    const fetchedAt = new Date().toISOString();

    db.records[cacheKey] = { displayName, fetchedAt, weather: weatherData };
    saveDb(db);

    return res.status(200).json({
      ok: true,
      source: "live",
      fetchedAt,
      displayName,
      weather: weatherData,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
