export interface WeatherTelemetry {
  temperatureC: number;
  feelsLikeC: number;
  humidityPct: number;
  windKmh: number;
  condition: string;
  aqi: number;
  aqiCategory: string;
  source: "open-meteo" | "fallback";
  updatedAt: string;
}

const weatherCache = new Map<
  string,
  { data: WeatherTelemetry; expiresAt: number }
>();

function interpretWeatherCode(code: number): string {
  if (code === 0) return "Clear Sky";
  if ([1, 2, 3].includes(code)) return "Partly Cloudy";
  if ([45, 48].includes(code)) return "Hazy / Mist";
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code))
    return "Monsoon Showers";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return "Mild Urban Breeze";
}

function interpretAqi(aqi: number): string {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Sensitive";
  return "Unhealthy";
}

export async function getCityWeatherTelemetry(
  lat = 18.5204,
  lng = 73.8567
): Promise<WeatherTelemetry> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = weatherCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  try {
    const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m`;
    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=us_aqi`;

    const [forecastRes, aqiRes] = await Promise.all([
      fetch(forecastUrl, { signal: AbortSignal.timeout(3000) }),
      fetch(aqiUrl, { signal: AbortSignal.timeout(3000) }),
    ]);

    if (!forecastRes.ok) {
      throw new Error(`Open-Meteo forecast HTTP ${forecastRes.status}`);
    }

    const forecastJson = await forecastRes.json();
    const aqiJson = aqiRes.ok ? await aqiRes.json() : null;

    const current = forecastJson.current || {};
    const aqiVal = Math.round(aqiJson?.current?.us_aqi ?? 64);

    const data: WeatherTelemetry = {
      temperatureC: Number((current.temperature_2m ?? 27.4).toFixed(1)),
      feelsLikeC: Number((current.apparent_temperature ?? 28.9).toFixed(1)),
      humidityPct: Math.round(current.relative_humidity_2m ?? 62),
      windKmh: Number((current.wind_speed_10m ?? 11.2).toFixed(1)),
      condition: interpretWeatherCode(Number(current.weather_code ?? 2)),
      aqi: aqiVal,
      aqiCategory: interpretAqi(aqiVal),
      source: "open-meteo",
      updatedAt: new Date().toISOString(),
    };

    weatherCache.set(key, { data, expiresAt: Date.now() + 10 * 60 * 1000 });
    return data;
  } catch {
    const fallback: WeatherTelemetry = {
      temperatureC: 27.6,
      feelsLikeC: 29.1,
      humidityPct: 64,
      windKmh: 12.4,
      condition: "Partly Cloudy",
      aqi: 68,
      aqiCategory: "Moderate",
      source: "fallback",
      updatedAt: new Date().toISOString(),
    };
    weatherCache.set(key, {
      data: fallback,
      expiresAt: Date.now() + 2 * 60 * 1000,
    });
    return fallback;
  }
}
