from typing import Any

import httpx

from app.config import Settings
from app.models import ApiMeta, Coordinates, EarthFeature, FeatureCollection
from app.services.cache import ResponseCache
from app.services.http import cached_get_json


EONET_URL = "https://eonet.gsfc.nasa.gov/api/v3/events"
POWER_URL = "https://power.larc.nasa.gov/api/temporal/daily/point"
FIRMS_URL = "https://firms.modaps.eosdis.nasa.gov/api/area/csv"


class NasaClient:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.cache = ResponseCache(settings.echolens_cache_db, settings.echolens_cache_ttl_seconds)

    async def natural_events(self, status: str = "open", limit: int = 75) -> FeatureCollection:
        params = {"status": status, "limit": limit}
        if self.settings.nasa_api_key:
            params["api_key"] = self.settings.nasa_api_key

        async def fetch() -> Any:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.get(EONET_URL, params=params)
                response.raise_for_status()
                return response.json()

        payload, cached, stale = await cached_get_json(
            self.cache,
            f"eonet:{status}:{limit}",
            fetch,
        )
        features = [self._event_to_feature(event) for event in payload.get("events", [])]
        return FeatureCollection(
            meta=ApiMeta(source="NASA EONET v3", cached=cached, stale=stale),
            features=[feature for feature in features if feature is not None],
        )

    async def fires(
        self,
        bbox: str = "-180,-90,180,90",
        days: int = 1,
        source: str = "VIIRS_SNPP_NRT",
    ) -> FeatureCollection:
        if not self.settings.nasa_firms_map_key:
            return FeatureCollection(
                meta=ApiMeta(
                    source="NASA FIRMS",
                    missing_key=True,
                    message="Set NASA_FIRMS_MAP_KEY to load active fire detections.",
                ),
                features=[],
            )

        async def fetch() -> Any:
            url = f"{FIRMS_URL}/{self.settings.nasa_firms_map_key}/{source}/{bbox}/{days}"
            async with httpx.AsyncClient(timeout=30) as client:
                response = await client.get(url)
                response.raise_for_status()
                return response.text

        payload, cached, stale = await cached_get_json(
            self.cache,
            f"fires:{source}:{bbox}:{days}",
            fetch,
        )
        features = self._parse_firms_csv(payload)
        return FeatureCollection(
            meta=ApiMeta(source="NASA FIRMS", cached=cached, stale=stale),
            features=features,
        )

    async def climate(
        self,
        lat: float,
        lon: float,
        start: str,
        end: str,
        parameters: str = "T2M,PRECTOTCORR,WS2M",
    ) -> FeatureCollection:
        params = {
            "latitude": lat,
            "longitude": lon,
            "start": start,
            "end": end,
            "parameters": parameters,
            "community": "AG",
            "format": "JSON",
        }

        async def fetch() -> Any:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.get(POWER_URL, params=params)
                response.raise_for_status()
                return response.json()

        payload, cached, stale = await cached_get_json(
            self.cache,
            f"climate:{lat}:{lon}:{start}:{end}:{parameters}",
            fetch,
        )
        properties = payload.get("properties", {}).get("parameter", {})
        latest_values = {
            parameter: next(reversed(values.values()), None)
            for parameter, values in properties.items()
            if isinstance(values, dict) and values
        }
        return FeatureCollection(
            meta=ApiMeta(source="NASA POWER", cached=cached, stale=stale),
            features=[
                EarthFeature(
                    id=f"climate:{lat}:{lon}",
                    layer="climate",
                    title="Climate sample",
                    coordinates=Coordinates(lat=lat, lon=lon),
                    properties=latest_values,
                )
            ],
        )

    def _event_to_feature(self, event: dict[str, Any]) -> EarthFeature | None:
        geometries = event.get("geometry") or []
        geometry = geometries[-1] if geometries else None
        coordinates = None
        if geometry and geometry.get("coordinates"):
            raw = geometry["coordinates"]
            if isinstance(raw, list) and len(raw) >= 2 and all(isinstance(v, (int, float)) for v in raw[:2]):
                coordinates = Coordinates(lat=float(raw[1]), lon=float(raw[0]))

        categories = event.get("categories") or []
        return EarthFeature(
            id=event.get("id", event.get("title", "event")),
            layer="natural_events",
            title=event.get("title", "Natural event"),
            coordinates=coordinates,
            status=event.get("closed") and "closed" or "open",
            observed_at=geometry.get("date") if geometry else None,
            properties={
                "categories": [category.get("title") for category in categories],
                "link": event.get("link"),
                "closed": event.get("closed"),
            },
        )

    def _parse_firms_csv(self, payload: str) -> list[EarthFeature]:
        lines = [line for line in payload.splitlines() if line.strip()]
        if len(lines) <= 1:
            return []
        headers = [header.strip() for header in lines[0].split(",")]
        features: list[EarthFeature] = []
        for index, line in enumerate(lines[1:501]):
            values = [value.strip() for value in line.split(",")]
            row = dict(zip(headers, values, strict=False))
            lat = row.get("latitude")
            lon = row.get("longitude")
            if lat is None or lon is None:
                continue
            confidence = row.get("confidence", "unknown")
            features.append(
                EarthFeature(
                    id=f"fire:{row.get('acq_date', '')}:{row.get('acq_time', '')}:{index}",
                    layer="fires",
                    title="Active fire detection",
                    coordinates=Coordinates(lat=float(lat), lon=float(lon)),
                    value=row.get("frp"),
                    unit="MW",
                    status="active",
                    severity=str(confidence),
                    observed_at=f"{row.get('acq_date', '')} {row.get('acq_time', '')}".strip(),
                    properties=row,
                )
            )
        return features

