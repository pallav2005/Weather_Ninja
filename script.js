const state = {
  unit: 'metric',
  currentWeather: null,
  forecastDays: [],
  cityName: '',
  requestId: 0,
  weatherEffectType: '',
  weatherEffectCleanupTimer: null,
  weatherEffectInterval: null,
};

const els = {
  searchForm: document.getElementById('searchForm'),
  cityInput: document.getElementById('cityInput'),
  searchBtn: document.getElementById('searchBtn'),
  locateBtn: document.getElementById('locateBtn'),
  unitToggle: document.getElementById('unitToggle'),
  historyList: document.getElementById('historyList'),
  errorMessage: document.getElementById('errorMessage'),
  loadingState: document.getElementById('loadingState'),
  currentWeather: document.getElementById('currentWeather'),
  packingSuggestions: document.getElementById('packingSuggestions'),
  forecastList: document.getElementById('forecastList'),
  currentBadge: document.getElementById('currentBadge'),
  weatherEffects: document.getElementById('weather-effects'),
};

function toDisplayTemp(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '—';
  }
  if (state.unit === 'metric') {
    return `${Math.round(value)}°C`;
  }
  return `${Math.round(value * 9 / 5 + 32)}°F`;
}

function formatTime(value) {
  if (!value) return '—';
  const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value);
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function getWeatherIconUrl(icon) {
  return `https://openweathermap.org/img/wn/${icon}@2x.png`;
}

function getWeatherCodeLabel(code, isDay) {
  const labels = {
    0: isDay ? 'Clear sky' : 'Clear night',
    1: 'Mostly clear',
    2: 'Partly cloudy',
    3: 'Cloudy',
    45: 'Fog',
    48: 'Rime fog',
    51: 'Light drizzle',
    53: 'Drizzle',
    55: 'Heavy drizzle',
    61: 'Light rain',
    63: 'Rain',
    65: 'Heavy rain',
    71: 'Light snow',
    73: 'Snow',
    75: 'Heavy snow',
    80: 'Rain showers',
    81: 'Showers',
    82: 'Heavy showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with hail',
    99: 'Thunderstorm with hail',
  };
  return labels[code] || 'Clear';
}

function getWeatherCodeIcon(code, isDay) {
  const icons = {
    0: isDay ? '01d' : '01n',
    1: isDay ? '02d' : '02n',
    2: isDay ? '03d' : '03n',
    3: '04d',
    45: '50d',
    48: '50d',
    51: '09d',
    53: '09d',
    55: '09d',
    61: '10d',
    63: '10d',
    65: '10d',
    71: '13d',
    73: '13d',
    75: '13d',
    80: '09d',
    81: '09d',
    82: '09d',
    95: '11d',
    96: '11d',
    99: '11d',
  };
  return icons[code] || (isDay ? '01d' : '01n');
}

async function fetchWeatherFromOpenMeteo(city) {
  const geocodeUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const geocodeResponse = await fetch(geocodeUrl);
  if (!geocodeResponse.ok) {
    return null;
  }

  const geocodeData = await geocodeResponse.json();
  const location = geocodeData.results?.[0];
  if (!location) {
    return null;
  }

  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,surface_pressure,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=3`;
  const weatherResponse = await fetch(weatherUrl);
  if (!weatherResponse.ok) {
    return null;
  }

  const weatherData = await weatherResponse.json();
  const current = weatherData.current || {};
  const daily = weatherData.daily || {};

  return {
    cityName: `${location.name}${location.country ? `, ${location.country}` : ''}`,
    currentWeather: {
      city: location.name,
      country: location.country,
      main: getWeatherCodeLabel(current.weather_code, current.is_day),
      description: getWeatherCodeLabel(current.weather_code, current.is_day),
      icon: getWeatherCodeIcon(current.weather_code, current.is_day),
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      pressure: current.surface_pressure,
      windSpeed: current.wind_speed_10m,
      visibility: null,
      sunrise: daily.sunrise?.[0] || null,
      sunset: daily.sunset?.[0] || null,
    },
    forecastDays: (daily.time || []).slice(0, 3).map((date, index) => ({
      day: new Date(date).toLocaleDateString(undefined, { weekday: 'short' }),
      description: getWeatherCodeLabel(daily.weather_code?.[index], true),
      icon: getWeatherCodeIcon(daily.weather_code?.[index], true),
      minTemp: daily.temperature_2m_min?.[index],
      maxTemp: daily.temperature_2m_max?.[index],
    })),
  };
}

async function fetchWeatherFromCoordinates(latitude, longitude) {
  const reverseUrl = `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&language=en&format=json`;
  const reverseResponse = await fetch(reverseUrl);
  if (!reverseResponse.ok) {
    return null;
  }

  const reverseData = await reverseResponse.json();
  const place = reverseData.results?.[0] || reverseData.address;
  const cityName = place?.name || place?.city || place?.locality || place?.municipality || 'Your location';
  const countryName = place?.country || place?.country_code || '';

  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,surface_pressure,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=3`;
  const weatherResponse = await fetch(weatherUrl);
  if (!weatherResponse.ok) {
    return null;
  }

  const weatherData = await weatherResponse.json();
  const current = weatherData.current || {};
  const daily = weatherData.daily || {};

  return {
    cityName: `${cityName}${countryName ? `, ${countryName}` : ''}`,
    currentWeather: {
      city: cityName,
      country: countryName,
      main: getWeatherCodeLabel(current.weather_code, current.is_day),
      description: getWeatherCodeLabel(current.weather_code, current.is_day),
      icon: getWeatherCodeIcon(current.weather_code, current.is_day),
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      pressure: current.surface_pressure,
      windSpeed: current.wind_speed_10m,
      visibility: null,
      sunrise: daily.sunrise?.[0] || null,
      sunset: daily.sunset?.[0] || null,
    },
    forecastDays: (daily.time || []).slice(0, 3).map((date, index) => ({
      day: new Date(date).toLocaleDateString(undefined, { weekday: 'short' }),
      description: getWeatherCodeLabel(daily.weather_code?.[index], true),
      icon: getWeatherCodeIcon(daily.weather_code?.[index], true),
      minTemp: daily.temperature_2m_min?.[index],
      maxTemp: daily.temperature_2m_max?.[index],
    })),
  };
}

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function clearWeatherEffects(callback) {
  if (!els.weatherEffects) {
    return;
  }

  const layers = Array.from(els.weatherEffects.children);
  if (state.weatherEffectInterval) {
    window.clearInterval(state.weatherEffectInterval);
    state.weatherEffectInterval = null;
  }
  if (state.weatherEffectCleanupTimer) {
    window.clearTimeout(state.weatherEffectCleanupTimer);
    state.weatherEffectCleanupTimer = null;
  }

  layers.forEach((layer) => {
    layer.classList.add('is-removing');
  });
  els.weatherEffects.classList.remove('is-visible');

  if (!layers.length) {
    if (typeof callback === 'function') {
      callback();
    }
    return;
  }

  state.weatherEffectCleanupTimer = window.setTimeout(() => {
    layers.forEach((layer) => layer.remove());
    if (typeof callback === 'function') {
      callback();
    }
  }, prefersReducedMotion() ? 0 : 420);
}

function createSunEffect() {
  const layer = document.createElement('div');
  layer.className = 'weather-effect-layer sun-effect';
  const sun = document.createElement('div');
  sun.className = 'sun-core';
  const rays = document.createElement('div');
  rays.className = 'sun-rays';
  for (let index = 0; index < 8; index += 1) {
    const ray = document.createElement('span');
    ray.className = 'sun-ray';
    ray.style.transform = `rotate(${index * 45}deg)`;
    rays.appendChild(ray);
  }
  layer.appendChild(sun);
  layer.appendChild(rays);
  for (let index = 0; index < 8; index += 1) {
    const particle = document.createElement('span');
    particle.className = 'sun-particle';
    particle.style.left = `${10 + index * 10}%`;
    particle.style.top = `${12 + (index % 4) * 12}%`;
    particle.style.animationDelay = `${index * 0.3}s`;
    layer.appendChild(particle);
  }
  els.weatherEffects.appendChild(layer);
  requestAnimationFrame(() => layer.classList.add('is-active'));
}

function createCloudEffect() {
  const layer = document.createElement('div');
  layer.className = 'weather-effect-layer cloud-effect';
  [0.8, 1, 1.2].forEach((scale, index) => {
    const cloud = document.createElement('div');
    cloud.className = 'cloud';
    cloud.style.left = `${index * 24 + 6}%`;
    cloud.style.top = `${10 + index * 9}%`;
    cloud.style.transform = `scale(${scale})`;
    cloud.style.animationDuration = `${24 + index * 4}s`;
    cloud.style.animationDelay = `${index * -3}s`;
    layer.appendChild(cloud);
  });
  els.weatherEffects.appendChild(layer);
  requestAnimationFrame(() => layer.classList.add('is-active'));
}

function createRainEffect(isThunder = false) {
  const layer = document.createElement('div');
  layer.className = `weather-effect-layer ${isThunder ? 'thunder-effect' : 'rain-effect'}`;
  const mist = document.createElement('div');
  mist.className = 'mist-overlay';
  layer.appendChild(mist);
  for (let index = 0; index < 60; index += 1) {
    const drop = document.createElement('span');
    drop.className = 'rain-drop';
    drop.style.setProperty('--drop-left', `${Math.random() * 100}%`);
    drop.style.setProperty('--drop-height', `${8 + Math.random() * 8}px`);
    drop.style.setProperty('--drop-duration', `${0.6 + Math.random() * 0.4}s`);
    drop.style.setProperty('--drop-delay', `${Math.random() * 0.7}s`);
    layer.appendChild(drop);
  }
  if (isThunder) {
    const flash = document.createElement('div');
    flash.className = 'lightning-flash';
    layer.appendChild(flash);
    state.weatherEffectInterval = window.setInterval(() => {
      flash.classList.remove('active');
      void flash.offsetWidth;
      flash.classList.add('active');
      window.setTimeout(() => flash.classList.remove('active'), 180);
    }, 10000 + Math.random() * 6000);
  }
  els.weatherEffects.appendChild(layer);
  requestAnimationFrame(() => layer.classList.add('is-active'));
}

function createSnowEffect() {
  const layer = document.createElement('div');
  layer.className = 'weather-effect-layer snow-effect';
  for (let index = 0; index < 42; index += 1) {
    const flake = document.createElement('span');
    flake.className = 'snowflake';
    flake.style.setProperty('--flake-left', `${Math.random() * 100}%`);
    flake.style.setProperty('--flake-size', `${3 + Math.random() * 5}px`);
    flake.style.setProperty('--flake-duration', `${6 + Math.random() * 4}s`);
    flake.style.setProperty('--flake-delay', `${Math.random() * 0.8}s`);
    layer.appendChild(flake);
  }
  els.weatherEffects.appendChild(layer);
  requestAnimationFrame(() => layer.classList.add('is-active'));
}

function createFogEffect() {
  const layer = document.createElement('div');
  layer.className = 'weather-effect-layer';
  for (let index = 0; index < 3; index += 1) {
    const fog = document.createElement('div');
    fog.className = 'fog-layer';
    fog.style.left = `${index * 12}%`;
    fog.style.transform = `scale(${1 + index * 0.12})`;
    fog.style.animationDelay = `${index * -3}s`;
    layer.appendChild(fog);
  }
  els.weatherEffects.appendChild(layer);
  requestAnimationFrame(() => layer.classList.add('is-active'));
}

function createWindEffect() {
  const layer = document.createElement('div');
  layer.className = 'weather-effect-layer wind-effect';
  for (let index = 0; index < 10; index += 1) {
    const streak = document.createElement('span');
    streak.className = 'wind-streak';
    streak.style.setProperty('--streak-top', `${10 + index * 8}%`);
    streak.style.setProperty('--streak-duration', `${8 + Math.random() * 6}s`);
    streak.style.setProperty('--streak-delay', `${index * -0.5}s`);
    layer.appendChild(streak);
  }
  els.weatherEffects.appendChild(layer);
  requestAnimationFrame(() => layer.classList.add('is-active'));
}

function createWeatherEffect(type) {
  if (!els.weatherEffects || prefersReducedMotion()) {
    return;
  }

  switch (type) {
    case 'snow':
      createSnowEffect();
      break;
    case 'rain':
      createRainEffect(false);
      break;
    case 'thunder':
      createRainEffect(true);
      break;
    case 'fog':
      createFogEffect();
      break;
    case 'wind':
      createWindEffect();
      break;
    case 'cloud':
      createCloudEffect();
      break;
    default:
      createSunEffect();
  }

  els.weatherEffects.classList.add('is-visible');
}

function updateWeatherEffect(condition, temperature) {
  const text = (condition || '').toLowerCase();
  let effectType = 'sun';

  if (text.includes('thunder') || text.includes('storm')) {
    effectType = 'thunder';
  } else if (text.includes('snow')) {
    effectType = 'snow';
  } else if (text.includes('rain') || text.includes('drizzle') || text.includes('showers')) {
    effectType = 'rain';
  } else if (text.includes('fog') || text.includes('mist')) {
    effectType = 'fog';
  } else if (text.includes('cloud')) {
    effectType = 'cloud';
  } else if (temperature != null && temperature > 30) {
    effectType = 'sun';
  } else if (state.currentWeather?.windSpeed != null && state.currentWeather.windSpeed > 10) {
    effectType = 'wind';
  } else {
    effectType = 'sun';
  }

  if (state.weatherEffectType === effectType && els.weatherEffects?.querySelector('.weather-effect-layer')) {
    return;
  }

  state.weatherEffectType = effectType;
  clearWeatherEffects(() => createWeatherEffect(effectType));
}

function applyTheme(mainCondition, tempC) {
  const root = document.documentElement;
  const condition = (mainCondition || '').toLowerCase();

  if (condition.includes('snow')) {
    root.style.setProperty('--bg-color', '#e9f6ff');
    root.style.setProperty('--accent-color', '#5ea0ff');
    root.style.setProperty('--card-bg', 'rgba(255,255,255,0.76)');
    root.style.setProperty('--text-color', '#13233b');
  } else if (condition.includes('rain') || condition.includes('drizzle')) {
    root.style.setProperty('--bg-color', '#dfeafe');
    root.style.setProperty('--accent-color', '#4f7bd1');
    root.style.setProperty('--card-bg', 'rgba(245,248,255,0.78)');
    root.style.setProperty('--text-color', '#14233c');
  } else if (condition.includes('thunderstorm')) {
    root.style.setProperty('--bg-color', '#2c2140');
    root.style.setProperty('--accent-color', '#7c6cff');
    root.style.setProperty('--card-bg', 'rgba(36,32,58,0.76)');
    root.style.setProperty('--text-color', '#e9e7ff');
  } else if (condition.includes('cloud')) {
    root.style.setProperty('--bg-color', '#e8ebf2');
    root.style.setProperty('--accent-color', '#677285');
    root.style.setProperty('--card-bg', 'rgba(250,251,253,0.76)');
    root.style.setProperty('--text-color', '#1b2533');
  } else if (tempC > 30) {
    root.style.setProperty('--bg-color', '#ffe8c7');
    root.style.setProperty('--accent-color', '#ff8a3d');
    root.style.setProperty('--card-bg', 'rgba(255,248,240,0.76)');
    root.style.setProperty('--text-color', '#3b2205');
  } else {
    root.style.setProperty('--bg-color', '#fff2c9');
    root.style.setProperty('--accent-color', '#ffb62b');
    root.style.setProperty('--card-bg', 'rgba(255,250,241,0.76)');
    root.style.setProperty('--text-color', '#342406');
  }
}

function setLoading(isLoading) {
  els.searchBtn.disabled = isLoading;
  els.locateBtn.disabled = isLoading;
  els.loadingState.classList.toggle('active', isLoading);
}

function renderSkeleton() {
  els.currentWeather.innerHTML = `
    <div class="weather-top">
      <div class="weather-main">
        <div class="skeleton-line" style="width: 60%;"></div>
        <div class="skeleton-line" style="width: 80%;"></div>
      </div>
      <div class="skeleton-card" style="width: 92px; height: 92px; border-radius: 24px;"></div>
    </div>
    <div class="chip-grid">
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
    </div>
  `;
  els.packingSuggestions.innerHTML = `
    <div class="suggestion-pill"><span class="suggestion-icon">⏳</span><span class="skeleton-line" style="width: 110px;"></span></div>
    <div class="suggestion-pill"><span class="suggestion-icon">⏳</span><span class="skeleton-line" style="width: 120px;"></span></div>
    <div class="suggestion-pill"><span class="suggestion-icon">⏳</span><span class="skeleton-line" style="width: 95px;"></span></div>
  `;
  els.forecastList.innerHTML = [1, 2, 3].map(() => '<div class="skeleton-card"></div>').join('');
}

function clearResults() {
  els.currentWeather.innerHTML = '';
  els.packingSuggestions.innerHTML = '';
  els.forecastList.innerHTML = '';
}

function renderHistory() {
  const history = JSON.parse(localStorage.getItem('weather-history') || '[]');
  els.historyList.innerHTML = history.length
    ? history.map((entry) => `<button class="history-item" data-city="${entry}">${entry}</button>`).join('')
    : '';
}

function saveHistory(city) {
  const history = JSON.parse(localStorage.getItem('weather-history') || '[]');
  const normalized = city.trim();
  const nextHistory = [normalized, ...history.filter((item) => item !== normalized)].filter(Boolean).slice(0, 5);
  localStorage.setItem('weather-history', JSON.stringify(nextHistory));
  renderHistory();
}

function setWeatherState(data) {
  state.currentWeather = data?.currentWeather ?? null;
  state.cityName = data?.cityName ?? '';
  state.forecastDays = data?.forecastDays ?? [];
}

function resetWeatherState() {
  state.currentWeather = null;
  state.forecastDays = [];
  state.cityName = '';
  clearResults();
  clearWeatherEffects();
  els.currentBadge.textContent = '—';
  applyTheme('Clear', 20);
}

function renderCurrentWeather() {
  if (!state.currentWeather) {
    return;
  }

  const {
    icon,
    temperature,
    feelsLike,
    windSpeed,
    humidity,
    pressure,
    visibility,
    sunrise,
    sunset,
    main,
    description,
  } = state.currentWeather;
  const iconUrl = getWeatherIconUrl(icon);
  const tempDisplay = toDisplayTemp(temperature);
  const feelsLikeTemp = toDisplayTemp(feelsLike);
  const wind = windSpeed != null ? `${windSpeed} m/s` : '—';
  const humidityValue = humidity != null ? `${humidity}%` : '—';
  const pressureValue = pressure != null ? `${pressure} hPa` : '—';
  const visibilityValue = visibility != null ? `${Math.round(visibility / 1000)} km` : '—';
  const sunriseTime = formatTime(sunrise);
  const sunsetTime = formatTime(sunset);

  els.currentBadge.textContent = `${main} • ${description}`;
  els.currentWeather.innerHTML = `
    <div class="weather-top">
      <div class="weather-main">
        <div class="temp-value">${tempDisplay}</div>
        <div class="city-name">${state.cityName}</div>
        <div class="condition-line">${description}</div>
      </div>
      <div class="weather-icon" aria-hidden="true">
        <img src="${iconUrl}" alt="${main}" />
      </div>
    </div>
    <div class="chip-grid">
      <div class="info-chip"><strong>Feels like</strong><span>${feelsLikeTemp}</span></div>
      <div class="info-chip"><strong>Humidity</strong><span>${humidityValue}</span></div>
      <div class="info-chip"><strong>Wind</strong><span>${wind}</span></div>
      <div class="info-chip"><strong>Pressure</strong><span>${pressureValue}</span></div>
      <div class="info-chip"><strong>Visibility</strong><span>${visibilityValue}</span></div>
      <div class="info-chip"><strong>Sunrise / Sunset</strong><span>${sunriseTime} • ${sunsetTime}</span></div>
    </div>
  `;
}

function getPackingSuggestions() {
  if (!state.currentWeather) {
    return [];
  }

  const suggestions = [];
  const weather = state.currentWeather;
  const condition = weather.main.toLowerCase();
  const isMetric = state.unit === 'metric';
  const tempValue = isMetric ? weather.temperature : weather.temperature * 9 / 5 + 32;
  const add = (shouldAdd, item) => shouldAdd && suggestions.push(item);

  add(condition.includes('rain') || condition.includes('drizzle') || condition.includes('thunderstorm'), { icon: '☔', label: 'Pack an umbrella' });
  add(tempValue < (isMetric ? 10 : 50), { icon: '🧥', label: 'Heavy coat' });
  add(tempValue < (isMetric ? 10 : 50), { icon: '🧤', label: 'Gloves' });
  add(tempValue > (isMetric ? 30 : 86), { icon: '🩳', label: 'Light clothing' });
  add(tempValue > (isMetric ? 30 : 86), { icon: '🧴', label: 'Sunscreen' });
  add(weather.humidity > 70, { icon: '🌬️', label: 'Breathable fabrics recommended' });
  add(condition.includes('snow'), { icon: '🥾', label: 'Waterproof boots' });
  if (!suggestions.length) {
    suggestions.push({ icon: '🌤️', label: 'Casual layers work well' });
  }

  return suggestions;
}

function renderPackingSuggestions() {
  const suggestions = getPackingSuggestions();
  els.packingSuggestions.innerHTML = suggestions
    .map((item) => `<div class="suggestion-pill"><span class="suggestion-icon">${item.icon}</span><span>${item.label}</span></div>`)
    .join('');
}

function renderForecast() {
  if (!state.forecastDays.length) {
    return;
  }

  els.forecastList.innerHTML = state.forecastDays
    .slice(0, 3)
    .map((day) => {
      const iconUrl = getWeatherIconUrl(day.icon);
      return `
        <article class="forecast-item">
          <h3>${day.day}</h3>
          <div class="forecast-icon"><img src="${iconUrl}" alt="${day.description}" /></div>
          <div class="forecast-meta">
            <span>${day.description}</span>
            <span>Min ${toDisplayTemp(day.minTemp)}</span>
            <span>Max ${toDisplayTemp(day.maxTemp)}</span>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderWeather() {
  if (!state.currentWeather) {
    return;
  }
  applyTheme(state.currentWeather.main, state.currentWeather.temperature);
  updateWeatherEffect(state.currentWeather.main, state.currentWeather.temperature);
  renderCurrentWeather();
  renderPackingSuggestions();
  renderForecast();
}

function showError(message, title = 'Weather unavailable') {
  els.errorMessage.innerHTML = `
    <div class="error-card">
      <div aria-hidden="true">⚠️</div>
      <div>
        <strong>${title}</strong>
        <div>${message}</div>
      </div>
    </div>
  `;
}

function clearError() {
  els.errorMessage.innerHTML = '';
}

async function fetchWeatherForCity(city) {
  const requestId = ++state.requestId;
  clearError();
  clearResults();
  clearWeatherEffects();
  renderSkeleton();
  setLoading(true);

  try {
    if (!city || !city.trim()) {
      throw new Error('Please enter a city name.');
    }

    const weatherData = await fetchWeatherFromOpenMeteo(city);
    if (!weatherData) {
      throw new Error('We could not find a matching place. Please try another city.');
    }

    if (requestId !== state.requestId) {
      return;
    }

    state.currentWeather = weatherData.currentWeather;
    state.cityName = weatherData.cityName;
    state.forecastDays = weatherData.forecastDays;
    saveHistory(state.cityName);
    renderWeather();
  } catch (error) {
    if (requestId !== state.requestId) {
      return;
    }
    showError(error.message || 'Please try another city.', 'Weather unavailable');
    state.currentWeather = null;
    state.forecastDays = [];
    state.cityName = '';
    clearResults();
    clearWeatherEffects();
    els.currentBadge.textContent = '—';
    applyTheme('Clear', 20);
  } finally {
    if (requestId === state.requestId) {
      setLoading(false);
    }
  }
}

els.searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const city = els.cityInput.value.trim();
  if (!city) {
    showError('Please enter a city name.');
    return;
  }
  fetchWeatherForCity(city);
});

els.locateBtn.addEventListener('click', () => {
  if (!navigator.geolocation) {
    showError('Geolocation is not supported in this browser.');
    return;
  }

  clearError();
  clearResults();
  renderSkeleton();
  setLoading(true);

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;
      const requestId = ++state.requestId;
      try {
        const locationWeather = await fetchWeatherFromCoordinates(latitude, longitude);
        if (!locationWeather || requestId !== state.requestId) {
          throw new Error('Unable to get weather for your location.');
        }
        setWeatherState(locationWeather);
        saveHistory(state.cityName);
        renderWeather();
      } catch (error) {
        showError(error.message || 'Unable to access your location right now.');
        resetWeatherState();
      } finally {
        if (requestId === state.requestId) {
          setLoading(false);
        }
      }
    },
    (error) => {
      let message = 'Unable to access your location right now.';
      if (error.code === 1) {
        message = 'Location permission was denied. Please allow location access and try again.';
      } else if (error.code === 2) {
        message = 'Location information is unavailable in this browser.';
      } else if (error.code === 3) {
        message = 'Location request timed out. Please try again.';
      }
      showError(message);
      resetWeatherState();
      setLoading(false);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
});

els.unitToggle.addEventListener('click', () => {
  state.unit = state.unit === 'metric' ? 'imperial' : 'metric';
  els.unitToggle.textContent = state.unit === 'metric' ? '°F' : '°C';
  els.unitToggle.setAttribute('aria-pressed', String(state.unit === 'imperial'));
  if (state.currentWeather) {
    renderWeather();
  }
});

renderHistory();
clearWeatherEffects();
applyTheme('Clear', 20);
