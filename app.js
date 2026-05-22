// Prešov Coordinates and Open-Meteo API URL
const apiUrl = 'https://api.open-meteo.com/v1/forecast?latitude=49.0018&longitude=21.2393&current=temperature_2m,apparent_temperature&hourly=temperature_2m,apparent_temperature,precipitation_probability,uv_index&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,precipitation_probability_max,uv_index_max,sunrise,sunset&timezone=Europe%2FBerlin';

let weatherData = null;

// DOM Elements
const currentTempEl = document.getElementById('current-temp');
const feelsLikeEl = document.getElementById('feels-like');
const rainChanceEl = document.getElementById('rain-chance');
const uvIndexEl = document.getElementById('uv-index');
const sunStatusEl = document.getElementById('sun-status');
const forecastListEl = document.getElementById('forecast-list');
const tabHourly = document.getElementById('tab-hourly');
const tabDaily = document.getElementById('tab-daily');

// Modal Elements
const modal = document.getElementById('weather-modal');
const closeModalBtn = document.getElementById('close-modal');
const modalTitle = document.getElementById('modal-title');
const modalTemp = document.getElementById('modal-temp');
const modalFeels = document.getElementById('modal-feels');
const modalRain = document.getElementById('modal-rain');
const modalUv = document.getElementById('modal-uv');
const modalSun = document.getElementById('modal-sun-status');

// Initialize App
async function initApp() {
    registerServiceWorker();
    await fetchWeather();
}

// Fetch Data from Open-Meteo
async function fetchWeather() {
    try {
        const response = await fetch(apiUrl);
        weatherData = await response.json();
        
        updateCurrentWeather();
        renderHourly(); // Default view
    } catch (error) {
        console.error("Failed to fetch weather:", error);
        currentTempEl.textContent = "Err";
    }
}

// Format time from ISO string (e.g., "2026-05-23T05:00" -> "05:00")
function formatTime(isoString) {
    const date = new Date(isoString);
    return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

// Get Sunrise/Sunset logic based on a specific time
function getSunLogic(targetDate, sunriseStr, sunsetStr, tomorrowSunriseStr) {
    const now = targetDate.getTime();
    const sunrise = new Date(sunriseStr).getTime();
    const sunset = new Date(sunsetStr).getTime();
    
    if (now < sunrise) {
        return `Sunrise at ${formatTime(sunriseStr)}`;
    } else if (now >= sunrise && now < sunset) {
        return `Sunset at ${formatTime(sunsetStr)}`;
    } else {
        return `Sunrise at ${formatTime(tomorrowSunriseStr)}`;
    }
}

// Update Top Section
function updateCurrentWeather() {
    const current = weatherData.current;
    const hourly = weatherData.hourly;
    const daily = weatherData.daily;
    
    // Find the current hour index to get current rain and UV (since standard 'current' doesn't include them)
    const now = new Date();
    const currentHourString = now.toISOString().slice(0, 14) + "00"; // roughly matches API format
    let hourIndex = hourly.time.findIndex(t => t.startsWith(now.toISOString().slice(0, 13)));
    if (hourIndex === -1) hourIndex = 0; // fallback

    currentTempEl.textContent = `${Math.round(current.temperature_2m)}°`;
    feelsLikeEl.textContent = `Feels like ${Math.round(current.apparent_temperature)}°`;
    rainChanceEl.textContent = `Rain ${hourly.precipitation_probability[hourIndex]}%`;
    uvIndexEl.textContent = `UV ${Math.round(hourly.uv_index[hourIndex])}`;
    
    // Sun Status
    sunStatusEl.textContent = getSunLogic(now, daily.sunrise[0], daily.sunset[0], daily.sunrise[1]);
}

// Render Hourly List
function renderHourly() {
    forecastListEl.innerHTML = '';
    const hourly = weatherData.hourly;
    const daily = weatherData.daily;
    const now = new Date();
    
    // Find where to start (current hour)
    let startIndex = hourly.time.findIndex(t => new Date(t) >= now);
    if (startIndex === -1) startIndex = 0;
    if (startIndex > 0) startIndex -= 1; // Include current hour

    // Show next 24 hours
    for (let i = startIndex; i < startIndex + 24; i++) {
        if (!hourly.time[i]) break;
        
        const timeObj = new Date(hourly.time[i]);
        const timeStr = i === startIndex ? "Now" : formatTime(hourly.time[i]);
        const temp = Math.round(hourly.temperature_2m[i]);
        
        const item = document.createElement('div');
        item.className = 'list-item';
        item.innerHTML = `<span>${timeStr}</span><span>${temp}°</span>`;
        
        // Modal Click Event
        item.onclick = () => {
            modalTitle.textContent = i === startIndex ? "Right Now" : `Today at ${timeStr}`;
            modalTemp.textContent = `${temp}°`;
            modalFeels.textContent = `${Math.round(hourly.apparent_temperature[i])}°`;
            modalRain.textContent = `${hourly.precipitation_probability[i]}%`;
            modalUv.textContent = `${Math.round(hourly.uv_index[i])}`;
            modalSun.textContent = getSunLogic(timeObj, daily.sunrise[0], daily.sunset[0], daily.sunrise[1]);
            modal.showModal();
        };
        
        forecastListEl.appendChild(item);
    }
}

// Render 7-Day List
function renderDaily() {
    forecastListEl.innerHTML = '';
    const daily = weatherData.daily;
    const today = new Date().getDay();
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 0; i < daily.time.length; i++) {
        const dateObj = new Date(daily.time[i]);
        const dayName = i === 0 ? "Today" : days[dateObj.getDay()];
        const minTemp = Math.round(daily.temperature_2m_min[i]);
        const maxTemp = Math.round(daily.temperature_2m_max[i]);
        
        const item = document.createElement('div');
        item.className = 'list-item';
        item.innerHTML = `<span>${dayName}</span><span><span style="color:var(--dim-text)">${minTemp}°</span> / ${maxTemp}°</span>`;
        
        // Modal Click Event
        item.onclick = () => {
            modalTitle.textContent = dayName;
            modalTemp.textContent = `${maxTemp}°`; // Using max temp as main display
            modalFeels.textContent = `${Math.round(daily.apparent_temperature_max[i])}°`;
            modalRain.textContent = `${daily.precipitation_probability_max[i]}%`;
            modalUv.textContent = `${Math.round(daily.uv_index_max[i])}`;
            
            // Sun logic for that specific day
            const tomorrowSunrise = daily.sunrise[i + 1] ? daily.sunrise[i + 1] : daily.sunrise[i];
            modalSun.textContent = getSunLogic(new Date(), daily.sunrise[i], daily.sunset[i], tomorrowSunrise);
            
            modal.showModal();
        };
        
        forecastListEl.appendChild(item);
    }
}

// Tab Switching Logic
tabHourly.onclick = () => {
    tabHourly.classList.add('active');
    tabDaily.classList.remove('active');
    renderHourly();
};

tabDaily.onclick = () => {
    tabDaily.classList.add('active');
    tabHourly.classList.remove('active');
    renderDaily();
};

// Close Modal Logic
closeModalBtn.onclick = () => {
    modal.close();
};

// Close modal if tapping outside the box
modal.addEventListener('click', (e) => {
    const dialogDimensions = modal.getBoundingClientRect();
    if (
        e.clientX < dialogDimensions.left ||
        e.clientX > dialogDimensions.right ||
        e.clientY < dialogDimensions.top ||
        e.clientY > dialogDimensions.bottom
    ) {
        modal.close();
    }
});

// Service Worker Registration
function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('service-worker.js')
                .then(reg => console.log('Service Worker Registered'))
                .catch(err => console.log('Service Worker Failed:', err));
        });
    }
}

// Boot up
initApp();