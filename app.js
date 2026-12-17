const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const geoBtn = document.getElementById("geo-btn");
const refreshBtn = document.getElementById("refresh-btn");
const statusEl = document.getElementById("status");
const contentEl = document.getElementById("weather-content");

const locationNameEl = document.getElementById("location-name");
const currentDateEl = document.getElementById("current-date");
const dataSourceBadgeEl = document.getElementById("data-source-badge");
const fetchedAtEl = document.getElementById("fetched-at");
const currentIconEl = document.getElementById("current-icon");
const currentTempEl = document.getElementById("current-temp");
const weatherDescEl = document.getElementById("weather-desc");
const apparentTempEl = document.getElementById("apparent-temp");
const humidityEl = document.getElementById("humidity");
const windSpeedEl = document.getElementById("wind-speed");
const precipitationEl = document.getElementById("precipitation");
const hourlyListEl = document.getElementById("hourly-list");
const dailyListEl = document.getElementById("daily-list");
const historyListEl = document.getElementById("history-list");

let lastQuery = { type: "city", city: "Seoul" };

const WMO_CODES = {
  0: ["맑음", "☀️"],
  1: ["대체로 맑음", "🌤️"],
  2: ["구름 조금", "⛅"],
  3: ["흐림", "☁️"],
  45: ["안개", "🌫️"],
  48: ["짙은 안개", "🌫️"],
  51: ["가벼운 이슬비", "🌦️"],
  53: ["이슬비", "🌦️"],
  55: ["강한 이슬비", "🌧️"],
  61: ["약한 비", "🌧️"],
  63: ["비", "🌧️"],
  65: ["강한 비", "🌧️"],
  71: ["약한 눈", "🌨️"],
  73: ["눈", "❄️"],
  75: ["강한 눈", "❄️"],
  80: ["소나기", "🌦️"],
  81: ["강한 소나기", "⛈️"],
  95: ["뇌우", "⛈️"],
  96: ["우박을 동반한 뇌우", "⛈️"],
  99: ["강한 뇌우", "⛈️"],
};

function getWeatherInfo(code) {
  return WMO_CODES[code] || ["알 수 없음", "🌡️"];
}

function showStatus(msg) {
  statusEl.textContent = msg;
  statusEl.classList.remove("hidden");
}

function hideStatus() {
  statusEl.classList.add("hidden");
}

async function requestBackendWeather(params, refresh = false) {
  showStatus(refresh ? "백엔드에서 실시간 데이터 재수집 중..." : "백엔드에서 날씨 데이터 조회 중...");
  try {
    const qs = new URLSearchParams(params);
    if (refresh) qs.set("refresh", "true");

    const res = await fetch(`/api/weather?${qs.toString()}`);
    const payload = await res.json();
    if (!res.ok || !payload.ok) {
      showStatus(payload.error || "날씨 데이터를 가져오지 못했습니다.");
      return;
    }

    renderWeather(payload.weather, payload.displayName, payload.source, payload.fetchedAt);
    hideStatus();
    contentEl.classList.remove("hidden");
    loadHistory();
  } catch (err) {
    showStatus("백엔드 서버(http://localhost:8080)에 연결할 수 없습니다. server.ps1이 실행 중인지 확인하세요.");
    console.error(err);
  }
}

async function loadHistory() {
  try {
    const res = await fetch("/api/history");
    const payload = await res.json();
    if (!payload.ok) return;

    historyListEl.innerHTML = "";
    payload.items.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-chip";
      const time = new Date(item.fetchedAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
      btn.textContent = `${item.displayName} (${Math.round(item.temp)}° · ${time})`;
      btn.addEventListener("click", () => {
        if (item.key.startsWith("city:")) {
          const city = item.key.replace("city:", "");
          lastQuery = { type: "city", city };
          requestBackendWeather({ city });
        }
      });
      historyListEl.appendChild(btn);
    });
  } catch (err) {
    console.error(err);
  }
}

function searchCity(city, refresh = false) {
  const trimmed = city.trim();
  if (!trimmed) return;
  lastQuery = { type: "city", city: trimmed };
  requestBackendWeather({ city: trimmed }, refresh);
}

function renderWeather(data, displayName, source, fetchedAt) {
  const cur = data.current;
  const [desc, icon] = getWeatherInfo(cur.weather_code);

  locationNameEl.textContent = displayName;
  currentDateEl.textContent = new Date().toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });

  dataSourceBadgeEl.textContent = source === "live" ? "실시간 수집 후 적재" : "백엔드 적재 캐시";
  dataSourceBadgeEl.className = `badge ${source === "live" ? "live" : ""}`;
  fetchedAtEl.textContent = `수집: ${new Date(fetchedAt).toLocaleTimeString("ko-KR")}`;

  currentIconEl.textContent = icon;
  currentTempEl.textContent = `${Math.round(cur.temperature_2m)}°`;
  weatherDescEl.textContent = desc;
  apparentTempEl.textContent = `${Math.round(cur.apparent_temperature)}°`;
  humidityEl.textContent = `${cur.relative_humidity_2m}%`;
  windSpeedEl.textContent = `${cur.wind_speed_10m} km/h`;
  precipitationEl.textContent = `${cur.precipitation} mm`;

  hourlyListEl.innerHTML = "";
  const nowIso = cur.time.slice(0, 13);
  let startIdx = data.hourly.time.findIndex((t) => t.startsWith(nowIso));
  if (startIdx < 0) startIdx = 0;

  for (let i = startIdx; i < Math.min(startIdx + 12, data.hourly.time.length); i++) {
    const timeStr = data.hourly.time[i].slice(11, 16);
    const temp = Math.round(data.hourly.temperature_2m[i]);
    const [, hIcon] = getWeatherInfo(data.hourly.weather_code[i]);

    const item = document.createElement("div");
    item.className = "hourly-item";
    item.innerHTML = `
      <span>${timeStr}</span>
      <span style="font-size:1.4rem">${hIcon}</span>
      <strong>${temp}°</strong>
    `;
    hourlyListEl.appendChild(item);
  }

  dailyListEl.innerHTML = "";
  data.daily.time.forEach((dateStr, idx) => {
    const d = new Date(dateStr);
    const label =
      idx === 0
        ? "오늘"
        : d.toLocaleDateString("ko-KR", { month: "numeric", day: "numeric", weekday: "short" });
    const [, dIcon] = getWeatherInfo(data.daily.weather_code[idx]);
    const maxT = Math.round(data.daily.temperature_2m_max[idx]);
    const minT = Math.round(data.daily.temperature_2m_min[idx]);

    const row = document.createElement("div");
    row.className = "daily-item";
    row.innerHTML = `
      <span>${label}</span>
      <span style="text-align:center;font-size:1.25rem">${dIcon}</span>
      <span class="daily-temps">${maxT}° <span class="daily-min">${minT}°</span></span>
    `;
    dailyListEl.appendChild(row);
  });
}

searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  searchCity(cityInput.value);
});

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    cityInput.value = btn.textContent;
    searchCity(btn.dataset.city);
  });
});

geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showStatus("이 브라우저에서는 위치 정보를 지원하지 않습니다.");
    return;
  }
  showStatus("현재 위치를 확인하는 중...");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      lastQuery = { type: "coords", lat: pos.coords.latitude, lon: pos.coords.longitude, name: "현재 위치" };
      requestBackendWeather({ lat: pos.coords.latitude, lon: pos.coords.longitude, name: "현재 위치" });
    },
    () => {
      showStatus("위치 권한이 거부되었거나 위치를 가져올 수 없습니다.");
    }
  );
});

refreshBtn.addEventListener("click", () => {
  if (lastQuery.type === "city") {
    requestBackendWeather({ city: lastQuery.city }, true);
  } else {
    requestBackendWeather({ lat: lastQuery.lat, lon: lastQuery.lon, name: lastQuery.name }, true);
  }
});

searchCity("Seoul");
