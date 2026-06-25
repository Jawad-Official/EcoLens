from typing import Any

import httpx

from app.config import Settings
from app.models import ApiMeta, Coordinates, EarthFeature, FeatureCollection
from app.services.cache import ResponseCache
from app.services.http import cached_get_json

# OpenAQ v3 – latest readings per sensor for PM2.5 (parameter id 2).
# The old /v3/latest endpoint was removed; the correct path is now
# /v3/parameters/{id}/latest  (one call per pollutant).
OPENAQ_LATEST_URL = "https://api.openaq.org/v3/parameters/2/latest"


class OpenAQClient:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.cache = ResponseCache(
            settings.echolens_cache_db, settings.echolens_cache_ttl_seconds
        )

    async def latest(
        self, country: str | None = None, limit: int = 100
    ) -> FeatureCollection:
        if not self.settings.openaq_api_key:
            return FeatureCollection(
                meta=ApiMeta(
                    source="OpenAQ v3",
                    missing_key=True,
                    message="Set OPENAQ_API_KEY to load air quality observations.",
                ),
                features=[],
            )

        params: dict[str, Any] = {"limit": limit}
        if country:
            params["countries_id"] = country

        async def fetch() -> Any:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.get(
                    OPENAQ_LATEST_URL,
                    params=params,
                    headers={"X-API-Key": self.settings.openaq_api_key or ""},
                )
                response.raise_for_status()
                return response.json()

        payload, cached, stale = await cached_get_json(
            self.cache,
            # New cache key so stale v3/latest entries are not reused
            f"openaq:pm25_v3:{country or 'global'}:{limit}",
            fetch,
        )
        return FeatureCollection(
            meta=ApiMeta(source="OpenAQ v3", cached=cached, stale=stale),
            features=self._normalize(payload.get("results", [])),
        )

    def _normalize(self, results: list[dict[str, Any]]) -> list[EarthFeature]:
        """
        Parse the OpenAQ v3 /parameters/{id}/latest response.

        Each result has the shape:
          {
            "datetime":    {"utc": "...", "local": "..."},
            "value":       12.5,
            "coordinates": {"latitude": 40.7, "longitude": -74.0},
            "sensorsId":   12345,
            "locationsId": 67890
          }
        """
        features: list[EarthFeature] = []
        for result in results:
            coordinates = result.get("coordinates") or {}
            lat = coordinates.get("latitude")
            lon = coordinates.get("longitude")
            value = result.get("value")
            if lat is None or lon is None or value is None:
                continue

            location_id = result.get("locationsId")
            datetime_info = result.get("datetime") or {}

            features.append(
                EarthFeature(
                    id=f"aq:{result.get('sensorsId')}",
                    layer="air_quality",
                    title=(
                        f"PM2.5 station {location_id}"
                        if location_id
                        else "Air quality station"
                    ),
                    coordinates=Coordinates(lat=float(lat), lon=float(lon)),
                    value=float(value),
                    unit="µg/m³",
                    status="PM2.5",
                    observed_at=datetime_info.get("utc"),
                    properties={
                        "sensorsId": result.get("sensorsId"),
                        "locationsId": location_id,
                        "pm25": float(value),
                    },
                )
            )
        return features
