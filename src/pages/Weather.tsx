import React, { useEffect, useState } from 'react';
import {
  Cloud,
  Sun,
  CloudRain,
  Wind,
  Search,
  Droplets,
  Gauge,
  Eye,
  MapPin,
  AlertCircle,
  CloudSnow,
  CloudLightning,
} from 'lucide-react';

interface WeatherData {
  weather: Array<{
    main: string;
    description: string;
    icon: string;
  }>;
  main: {
    temp: number;
    feels_like: number;
    temp_min: number;
    temp_max: number;
    humidity: number;
    pressure: number;
  };
  wind: {
    speed: number;
  };
  visibility?: number;
  sys?: {
    country?: string;
  };
  name: string;
}

interface ForecastItem {
  dt: number;
  main: {
    temp: number;
    humidity: number;
  };
  weather: Array<{
    main: string;
    description: string;
  }>;
}

interface ForecastData {
  list: ForecastItem[];
}

interface CitySuggestion {
  name: string;
  country: string;
  state?: string;
}

const QUICK_CITIES = ['Dhaka', 'Chittagong', 'Sylhet', 'London', 'Tokyo'];
const WEATHER_API_KEY = import.meta.env.VITE_OPENWEATHER_API_KEY as string | undefined;

const Weather: React.FC = () => {
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [forecastData, setForecastData] = useState<ForecastData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [city, setCity] = useState(() => {
    try {
      return localStorage.getItem('lastCity') || 'Dhaka';
    } catch {
      return 'Dhaka';
    }
  });
  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState<CitySuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Fetch current weather and 5-day forecast
  useEffect(() => {
    const controller = new AbortController();

    const fetchWeatherData = async () => {
      if (!WEATHER_API_KEY) {
        setError('Missing VITE_OPENWEATHER_API_KEY in .env configuration.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const encodedCity = encodeURIComponent(city);
        const [weatherRes, forecastRes] = await Promise.all([
          fetch(
            `https://api.openweathermap.org/data/2.5/weather?q=${encodedCity}&units=metric&appid=${WEATHER_API_KEY}`,
            { signal: controller.signal }
          ),
          fetch(
            `https://api.openweathermap.org/data/2.5/forecast?q=${encodedCity}&units=metric&appid=${WEATHER_API_KEY}`,
            { signal: controller.signal }
          ),
        ]);

        if (!weatherRes.ok) {
          throw new Error(`Could not find weather for "${city}". Try another city name.`);
        }

        const weatherJson = (await weatherRes.json()) as WeatherData;
        const forecastJson = forecastRes.ok ? ((await forecastRes.json()) as ForecastData) : null;

        setWeatherData(weatherJson);
        setForecastData(forecastJson);
        try {
          localStorage.setItem('lastCity', weatherJson.name || city);
        } catch {
          // ignore
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load weather data.');
      } finally {
        setLoading(false);
      }
    };

    void fetchWeatherData();
    return () => controller.abort();
  }, [city]);

  // Debounced city autocomplete
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed.length < 3 || !WEATHER_API_KEY) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
            trimmed
          )}&limit=5&appid=${WEATHER_API_KEY}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as CitySuggestion[];
        setSuggestions(data);
        setShowSuggestions(data.length > 0);
      } catch {
        // ignore abort/network issues during typing
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchInput]);

  const selectCity = (targetCity: string) => {
    setCity(targetCity);
    setSearchInput('');
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) return;
    selectCity(trimmed);
  };

  const renderWeatherIcon = (condition: string, size = 48) => {
    switch (condition.toLowerCase()) {
      case 'clear':
        return <Sun size={size} className="text-amber-500" />;
      case 'rain':
      case 'drizzle':
        return <CloudRain size={size} className="text-sky-500" />;
      case 'snow':
        return <CloudSnow size={size} className="text-cyan-400" />;
      case 'thunderstorm':
        return <CloudLightning size={size} className="text-indigo-500" />;
      default:
        return <Cloud size={size} className="text-slate-400" />;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header & city search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">Weather Forecast</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Current weather conditions and 5-day forecast by city.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                placeholder="Search any city..."
                aria-label="Search city for weather"
                className="input-field pl-10"
              />
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute z-20 left-0 right-0 mt-1.5 surface-card shadow-elevated overflow-hidden">
                  {suggestions.map((item, idx) => (
                    <button
                      key={`${item.name}-${item.country}-${idx}`}
                      type="button"
                      onMouseDown={() => selectCity(item.name)}
                      className="w-full px-4 py-2.5 text-left hover:bg-elevated transition-colors flex items-center justify-between text-sm"
                    >
                      <span className="font-medium text-ink">{item.name}</span>
                      <span className="text-xs text-ink-muted">
                        {item.state ? `${item.state}, ` : ''}
                        {item.country}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="submit" className="btn-primary px-3.5" aria-label="Search city">
              <Search size={16} />
            </button>
          </form>
        </div>
      </div>

      {/* Quick City Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted mr-1">
          Quick cities:
        </span>
        {QUICK_CITIES.map((quick) => {
          const active = city.toLowerCase() === quick.toLowerCase();
          return (
            <button
              key={quick}
              type="button"
              onClick={() => selectCity(quick)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                active
                  ? 'bg-accent-soft text-accent border-accent/30'
                  : 'bg-surface border-hairline text-ink-secondary hover:text-ink hover:border-hairline-strong'
              }`}
            >
              {quick}
            </button>
          );
        })}
      </div>

      {/* Error banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/25 flex flex-wrap items-center gap-3 text-sm text-red-500">
          <AlertCircle size={18} className="shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => selectCity('Dhaka')}
            className="btn-secondary py-1.5 text-xs"
          >
            Reset to Dhaka
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="surface-card p-8 animate-pulse space-y-6">
          <div className="flex justify-between items-center">
            <div className="space-y-3">
              <div className="h-5 w-36 rounded bg-subtle" />
              <div className="h-12 w-28 rounded bg-subtle" />
            </div>
            <div className="w-16 h-16 rounded-2xl bg-subtle" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-subtle" />
            ))}
          </div>
        </div>
      ) : (
        weatherData && (
          <>
            {/* Hero Current Weather */}
            <div className="surface-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-elevated border border-hairline text-xs font-medium text-ink-secondary">
                    <MapPin size={13} className="text-accent" />
                    <span>
                      {weatherData.name}
                      {weatherData.sys?.country ? `, ${weatherData.sys.country}` : ''}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-4">
                    <h2 className="metric-num font-display text-5xl sm:text-6xl font-bold text-ink">
                      {Math.round(weatherData.main.temp)}°C
                    </h2>
                    <div className="text-sm text-ink-secondary space-y-0.5">
                      <p className="capitalize font-medium text-ink">
                        {weatherData.weather[0]?.description}
                      </p>
                      <p className="metric-num text-xs text-ink-muted">
                        Feels like {Math.round(weatherData.main.feels_like)}°C · H:
                        {Math.round(weatherData.main.temp_max)}° L:
                        {Math.round(weatherData.main.temp_min)}°
                      </p>
                    </div>
                  </div>
                </div>

                <div className="w-20 h-20 rounded-2xl bg-elevated border border-hairline flex items-center justify-center shrink-0">
                  {renderWeatherIcon(weatherData.weather[0]?.main || 'Clouds', 44)}
                </div>
              </div>

              {/* Weather metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <MetricTile
                  icon={<Wind size={16} className="text-sky-500" />}
                  label="Wind Speed"
                  value={`${Math.round(weatherData.wind.speed * 3.6)} km/h`}
                />
                <MetricTile
                  icon={<Droplets size={16} className="text-indigo-500" />}
                  label="Humidity"
                  value={`${weatherData.main.humidity}%`}
                />
                <MetricTile
                  icon={<Gauge size={16} className="text-amber-500" />}
                  label="Pressure"
                  value={`${weatherData.main.pressure} hPa`}
                />
                <MetricTile
                  icon={<Eye size={16} className="text-emerald-500" />}
                  label="Visibility"
                  value={
                    typeof weatherData.visibility === 'number'
                      ? `${(weatherData.visibility / 1000).toFixed(1)} km`
                      : 'N/A'
                  }
                />
              </div>
            </div>

            {/* 5-Day Forecast */}
            {forecastData && forecastData.list.length > 0 && (
              <div className="surface-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-ink">5-Day Outlook</h3>
                  <span className="font-mono text-xs text-ink-muted">24-hour intervals</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {forecastData.list
                    .filter((_, idx) => idx % 8 === 0)
                    .slice(0, 5)
                    .map((entry) => (
                      <div
                        key={entry.dt}
                        className="p-4 rounded-xl bg-elevated border border-hairline flex flex-col items-center text-center gap-2"
                      >
                        <span className="font-mono text-xs font-semibold text-ink-secondary">
                          {new Date(entry.dt * 1000).toLocaleDateString('en-US', {
                            weekday: 'short',
                            day: 'numeric',
                          })}
                        </span>
                        <div className="my-1">
                          {renderWeatherIcon(entry.weather[0]?.main || 'Clouds', 30)}
                        </div>
                        <p className="metric-num font-display text-xl font-bold text-ink">
                          {Math.round(entry.main.temp)}°C
                        </p>
                        <p className="text-[11px] text-ink-muted capitalize line-clamp-1">
                          {entry.weather[0]?.description}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
};

const MetricTile: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({
  icon,
  label,
  value,
}) => (
  <div className="p-4 rounded-xl bg-elevated border border-hairline flex items-center gap-3">
    <div className="p-2 rounded-lg bg-surface border border-hairline shrink-0">{icon}</div>
    <div className="min-w-0">
      <p className="text-[11px] text-ink-muted">{label}</p>
      <p className="metric-num font-mono text-sm font-semibold text-ink truncate">{value}</p>
    </div>
  </div>
);

export default Weather;
