"""
Population data from GeoNames via OpenDataSoft (free, no API key).
Fetches the top 500 most-populated cities globally in 5 parallel pages.
"""

import asyncio
import math
from typing import Any

import httpx

from app.config import Settings
from app.models import ApiMeta, Coordinates, EarthFeature, FeatureCollection
from app.services.cache import ResponseCache
from app.services.http import cached_get_json

OPENDATASOFT_URL = (
    "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets"
    "/geonames-all-cities-with-a-population-1000/records"
)

_PAGES = 5  # 5 × 100 = 500 cities total
_PER_PAGE = 100  # OpenDataSoft maximum per request


def _city_weight(value: float, log_min: float, log_max: float) -> float:
    """Log-normalise city population → 0.1–1.0.
    Minimum 0.1 ensures even the smallest cities leave a visible spot."""
    if value <= 0:
        return 0.0
    log_val = math.log10(value)
    if log_max <= log_min:
        return 0.5
    raw = (log_val - log_min) / (log_max - log_min)
    return max(0.1, min(1.0, raw))


class CitiesClient:
    def __init__(self, settings: Settings) -> None:
        self.cache = ResponseCache(
            settings.echolens_cache_db, settings.echolens_cache_ttl_seconds
        )

    async def population(self) -> FeatureCollection:
        """Fetch top 500 cities by population and return as EarthFeatures."""
        raw = await asyncio.gather(
            *[
                self._fetch_page(offset)
                for offset in range(0, _PAGES * _PER_PAGE, _PER_PAGE)
            ],
            return_exceptions=True,
        )

        all_records: list[dict[str, Any]] = []
        all_cached = True
        any_stale = False

        for result in raw:
            if isinstance(result, BaseException):
                continue
            records, cached, stale = result
            all_records.extend(records)
            all_cached = all_cached and cached
            any_stale = any_stale or stale

        # Log-scale weight bounds
        values = [
            r["population"] for r in all_records if (r.get("population") or 0) > 0
        ]
        log_min = math.log10(min(values)) if values else 5.0
        log_max = math.log10(max(values)) if values else 8.0

        features: list[EarthFeature] = []
        seen: set[str] = set()
        for r in all_records:
            pop = r.get("population")
            coords = r.get("coordinates") or {}
            name = r.get("name") or ""
            country = r.get("cou_name_en") or ""
            if not pop or not name:
                continue
            lat = coords.get("lat")
            lon = coords.get("lon")
            if lat is None or lon is None:
                continue
            uid = f"{lat:.3f},{lon:.3f}"
            if uid in seen:
                continue
            seen.add(uid)
            features.append(
                EarthFeature(
                    id=f"pop:city:{float(lat):.3f},{float(lon):.3f}",
                    layer="population",
                    title=f"{name}, {country}" if country else name,
                    coordinates=Coordinates(lat=float(lat), lon=float(lon)),
                    value=float(pop),
                    unit="people",
                    properties={
                        "population": float(pop),
                        "weight": _city_weight(float(pop), log_min, log_max),
                    },
                )
            )

        return FeatureCollection(
            meta=ApiMeta(
                source="GeoNames / OpenDataSoft",
                cached=all_cached,
                stale=any_stale,
            ),
            features=features,
        )

    async def _fetch_page(self, offset: int) -> tuple[list[dict[str, Any]], bool, bool]:
        params = {
            "select": "name,coordinates,population,cou_name_en",
            "order_by": "population desc",
            "limit": _PER_PAGE,
            "offset": offset,
        }

        async def fetch() -> Any:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.get(OPENDATASOFT_URL, params=params)
                response.raise_for_status()
                return response.json().get("results", [])

        records, cached, stale = await cached_get_json(
            self.cache,
            f"cities:opendatasoft:v1:{offset}",
            fetch,
        )
        return records, cached, stale
