const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const geoBtn = document.getElementById("geo-btn");
const statusEl = document.getElementById("status");
const contentEl = document.getElementById("weather-content");

const locationNameEl = document.getElementById("location-name");
const currentDateEl = document.getElementById("current-date");
const currentIconEl = document.getElementById("current-icon");
const currentTempEl = document.getElementById("current-temp");
const weatherDescEl = document.getElementById("weather-desc");
const apparentTempEl = document.getElementById("apparent-temp");
const humidityEl = document.getElementById("humidity");
const windSpeedEl = document.getElementById("wind-speed");
const precipitationEl = document.getElementById("precipitation");
const hourlyListEl = document.getElementById("hourly-list");
const dailyListEl = document.getElementById("daily-list");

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

async function fetchWeatherByCoords(lat, lon, displayName) {
  showStatus("날씨 정보를 불러오는 중...");
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
      `&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min` +
      `&timezone=auto&forecast_days=7`;

    const res = await fetch(url);
    if (!res.ok) throw new Error("날씨 API 응답 오류");
    const data = await res.json();

    renderWeather(data, displayName);
    hideStatus();
    contentEl.classList.remove("hidden");
  } catch (err) {
    showStatus("날씨 정보를 가져오지 못했습니다. 잠시 후 다시 시도해주세요.");
    console.error(err);
  }
}

async function searchCity(city) {
  const trimmed = city.trim();
  if (!trimmed) return;

  showStatus(`"${trimmed}" 검색 중...`);
  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=1&language=ko&format=json`;
    const res = await fetch(geoUrl);
    if (!res.ok) throw new Error("위치 검색 오류");
    const data = await res.json();

    if (!data.results || data.results.length === 0) {
      showStatus(`"${trimmed}"에 해당하는 도시를 찾을 수 없습니다.`);
      return;
    }

    const place = data.results[0];
    const name = place.country ? `${place.name}, ${place.country}` : place.name;
    await fetchWeatherByCoords(place.latitude, place.longitude, name);
  } catch (err) {
    showStatus("도시 검색 중 오류가 발생했습니다.");
    console.error(err);
  }
}

function renderWeather(data, displayName) {
  const cur = data.current;
  const [desc, icon] = getWeatherInfo(cur.weather_code);

  locationNameEl.textContent = displayName;
  currentDateEl.textContent = new Date().toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });
  currentIconEl.textContent = icon;
  currentTempEl.textContent = `${Math.round(cur.temperature_2m)}°`;
  weatherDescEl.textContent = desc;
  apparentTempEl.textContent = `${Math.round(cur.apparent_temperature)}°`;
  humidityEl.textContent = `${cur.relative_humidity_2m}%`;
  windSpeedEl.textContent = `${cur.wind_speed_10m} km/h`;
  precipitationEl.textContent = `${cur.precipitation} mm`;

  // Hourly (next 12 hours)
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

  // Daily (7 days)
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
      fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude, "현재 위치");
    },
    () => {
      showStatus("위치 권한이 거부되었거나 위치를 가져올 수 없습니다.");
    }
  );
});

// 초기 기본 도시: 서울
searchCity("Seoul");
