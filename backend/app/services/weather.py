"""
Weather + wind data from Open-Meteo (free, no API key).

A 12° × 15° global grid (360 points) is fetched in one batch request.
Both temperature (current) and wind speed (wind) are derived from the
same cached API response — no extra network calls.
"""

from typing import Any

import httpx

from app.config import Settings
from app.models import ApiMeta, Coordinates, EarthFeature, FeatureCollection
from app.services.cache import ResponseCache
from app.services.http import cached_get_json

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"


def _make_grid() -> list[dict[str, Any]]:
    """
    Global grid at 12° lat × 15° lon → 360 evenly-spaced sample points.
    Single request stays well within Open-Meteo URL length limits.
    """
    grid: list[dict[str, Any]] = []
    for lat in range(-84, 85, 12):
        for lon in range(-165, 181, 15):
            ns = "N" if lat >= 0 else "S"
            ew = "E" if lon >= 0 else "W"
            grid.append(
                {
                    "name": f"{abs(lat)}{ns} {abs(lon)}{ew}",
                    "lat": float(lat),
                    "lon": float(lon),
                }
            )
    return grid


def _temp_weight(temp: float) -> float:
    """
    Map temperature → 0.05–1.0.
    −50 °C → 0.05 (cold, blue on heatmap)  ·  +50 °C → 1.0 (hot, red).
    Cold areas keep a small weight so they render as blue instead of invisible.
    """
    raw = (float(temp) + 50.0) / 100.0
    return max(0.05, min(1.0, raw))


def _wind_weight(speed: float) -> float:
    """
    Map wind speed (m/s) → 0.05–1.0.
    0 m/s → 0.05 (calm, light blue)  ·  30+ m/s → 1.0 (storm, red).
    """
    raw = float(speed) / 30.0
    return max(0.05, min(1.0, raw))


class WeatherClient:
    def __init__(self, settings: Settings) -> None:
        self.cache = ResponseCache(
            settings.echolens_cache_db, settings.echolens_cache_ttl_seconds
        )

    # ── Shared internal fetch ──────────────────────────────────────────────────

    async def _get_raw_data(self) -> tuple[list[Any], bool, bool]:
        """
        Fetch (or retrieve from cache) the full Open-Meteo grid response.
        Returns (list_of_location_data, cached, stale).
        Both current() and wind() call this so only one HTTP round-trip is made.
        """
        grid = _make_grid()
        lats = ",".join(str(c["lat"]) for c in grid)
        lons = ",".join(str(c["lon"]) for c in grid)

        async def fetch() -> Any:
            # httpx's params= encodes commas as %2C, but Open-Meteo's batch
            # API requires literal commas as coordinate separators.  Build the
            # query string manually so the URL reaches the server unchanged.
            raw_url = (
                f"{OPEN_METEO_URL}"
                f"?latitude={lats}"
                f"&longitude={lons}"
                f"&current=temperature_2m,relative_humidity_2m"
                f",wind_speed_10m,wind_direction_10m"
                f"&wind_speed_unit=ms"
                f"&timezone=auto"
            )
            async with httpx.AsyncClient(timeout=30) as client:
                response = await client.get(raw_url)
                response.raise_for_status()
                return response.json()

        payload, cached, stale = await cached_get_json(
            self.cache, "weather:grid_v4", fetch
        )
        locations = payload if isinstance(payload, list) else [payload]
        return locations, cached, stale

    # ── Public endpoints ────────────────────────────────────────────────────────

    async def current(self) -> FeatureCollection:
        """Temperature heatmap — one feature per grid point."""
        grid = _make_grid()
        locations, cached, stale = await self._get_raw_data()

        features: list[EarthFeature] = []
        for i, data in enumerate(locations):
            if i >= len(grid):
                break
            point = grid[i]
            cur = data.get("current", {})
            temp = cur.get("temperature_2m")
            humidity = cur.get("relative_humidity_2m")
            wind = cur.get("wind_speed_10m")
            features.append(
                EarthFeature(
                    id=f"weather:{point['lat']}:{point['lon']}",
                    layer="weather",
                    title=point["name"],
                    coordinates=Coordinates(lat=point["lat"], lon=point["lon"]),
                    value=temp,
                    unit="°C",
                    properties={
                        "temperature": temp,
                        "humidity": humidity,
                        "wind_speed": wind,
                        "weight": _temp_weight(float(temp))
                        if temp is not None
                        else 0.5,
                    },
                )
            )

        return FeatureCollection(
            meta=ApiMeta(source="Open-Meteo", cached=cached, stale=stale),
            features=features,
        )

    async def wind(self) -> FeatureCollection:
        """Wind speed heatmap — same grid, weight based on wind speed."""
        grid = _make_grid()
        locations, cached, stale = await self._get_raw_data()

        features: list[EarthFeature] = []
        for i, data in enumerate(locations):
            if i >= len(grid):
                break
            point = grid[i]
            cur = data.get("current", {})
            speed = cur.get("wind_speed_10m")
            direction = cur.get("wind_direction_10m")
            features.append(
                EarthFeature(
                    id=f"wind:{point['lat']}:{point['lon']}",
                    layer="wind",
                    title=point["name"],
                    coordinates=Coordinates(lat=point["lat"], lon=point["lon"]),
                    value=speed,
                    unit="m/s",
                    properties={
                        "wind_speed": speed,
                        "wind_direction": direction,
                        "weight": _wind_weight(float(speed))
                        if speed is not None
                        else 0.05,
                    },
                )
            )

        return FeatureCollection(
            meta=ApiMeta(source="Open-Meteo", cached=cached, stale=stale),
            features=features,
        )
