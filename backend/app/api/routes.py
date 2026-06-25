from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, Query

from app.config import Settings, get_settings
from app.models import FeatureCollection, HealthResponse, Layer, LayerResponse
from app.services.cities import CitiesClient
from app.services.nasa import NasaClient
from app.services.openaq import OpenAQClient
from app.services.weather import WeatherClient
from app.services.worldbank import WorldBankClient

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
async def health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    return HealthResponse(
        ok=True,
        configured_keys={
            "NASA_API_KEY": bool(settings.nasa_api_key),
            "NASA_FIRMS_MAP_KEY": bool(settings.nasa_firms_map_key),
            "OPENAQ_API_KEY": bool(settings.openaq_api_key),
        },
        cache_db=settings.echolens_cache_db,
    )


@router.get("/api/layers", response_model=LayerResponse)
async def layers(settings: Settings = Depends(get_settings)) -> LayerResponse:
    return LayerResponse(
        layers=[
            Layer(
                id="population",
                label="Population",
                description="Country-level population totals from World Bank.",
                status="available",
                source="World Bank",
            ),
            Layer(
                id="fires",
                label="Active Fires",
                description="Near-real-time thermal anomalies and fire detections.",
                status=settings.nasa_firms_map_key and "available" or "needs_key",
                source="NASA FIRMS",
                requires_key=True,
            ),
            Layer(
                id="air_quality",
                label="Air Quality",
                description="Latest pollution station measurements including PM and gases.",
                status=settings.openaq_api_key and "available" or "needs_key",
                source="OpenAQ",
                requires_key=True,
            ),
            Layer(
                id="climate",
                label="Climate",
                description="Temperature, precipitation, and wind samples.",
                status="available",
                source="NASA POWER",
            ),
            Layer(
                id="natural_events",
                label="Natural Events",
                description="Storms, volcanoes, wildfires, floods, and other events.",
                status="available",
                source="NASA EONET",
            ),
            Layer(
                id="weather",
                label="Weather",
                description="Current temperature, humidity, and wind for ~90 cities globally.",
                status="available",
                source="Open-Meteo",
                requires_key=False,
            ),
            Layer(
                id="wind",
                label="Wind",
                description="Global wind speed heatmap from current 10 m readings.",
                status="available",
                source="Open-Meteo",
                requires_key=False,
            ),
        ]
    )


@router.get("/api/events/natural", response_model=FeatureCollection)
async def natural_events(
    status: str = Query(default="open", pattern="^(open|closed|all)$"),
    limit: int = Query(default=75, ge=1, le=250),
    settings: Settings = Depends(get_settings),
) -> FeatureCollection:
    return await NasaClient(settings).natural_events(status=status, limit=limit)


@router.get("/api/fires", response_model=FeatureCollection)
async def fires(
    bbox: str = "-180,-90,180,90",
    days: int = Query(default=1, ge=1, le=10),
    source: str = "VIIRS_SNPP_NRT",
    settings: Settings = Depends(get_settings),
) -> FeatureCollection:
    return await NasaClient(settings).fires(bbox=bbox, days=days, source=source)


@router.get("/api/air-quality", response_model=FeatureCollection)
async def air_quality(
    country: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    settings: Settings = Depends(get_settings),
) -> FeatureCollection:
    return await OpenAQClient(settings).latest(country=country, limit=limit)


@router.get("/api/climate", response_model=FeatureCollection)
async def climate(
    lat: float = Query(default=31.9539, ge=-90, le=90),
    lon: float = Query(default=35.9106, ge=-180, le=180),
    settings: Settings = Depends(get_settings),
) -> FeatureCollection:
    today = datetime.now(UTC).date()
    start = (today - timedelta(days=7)).strftime("%Y%m%d")
    end = (today - timedelta(days=1)).strftime("%Y%m%d")
    return await NasaClient(settings).climate(lat=lat, lon=lon, start=start, end=end)


@router.get("/api/population", response_model=FeatureCollection)
async def population(
    settings: Settings = Depends(get_settings),
) -> FeatureCollection:
    return await CitiesClient(settings).population()


@router.get("/api/weather", response_model=FeatureCollection)
async def weather(settings: Settings = Depends(get_settings)) -> FeatureCollection:
    return await WeatherClient(settings).current()


@router.get("/api/wind", response_model=FeatureCollection)
async def wind(settings: Settings = Depends(get_settings)) -> FeatureCollection:
    return await WeatherClient(settings).wind()
