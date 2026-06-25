from typing import Any, Literal

from pydantic import BaseModel, Field

LayerId = Literal[
    "population", "fires", "air_quality", "climate", "natural_events", "weather", "wind"
]
LayerStatus = Literal["available", "needs_key", "degraded"]


class Coordinates(BaseModel):
    lat: float
    lon: float


class ApiMeta(BaseModel):
    source: str
    cached: bool = False
    stale: bool = False
    missing_key: bool = False
    message: str | None = None


class Layer(BaseModel):
    id: LayerId
    label: str
    description: str
    status: LayerStatus
    source: str
    requires_key: bool = False


class LayerResponse(BaseModel):
    layers: list[Layer]


class HealthResponse(BaseModel):
    ok: bool
    configured_keys: dict[str, bool]
    cache_db: str


class EarthFeature(BaseModel):
    id: str
    layer: LayerId
    title: str
    coordinates: Coordinates | None = None
    value: float | str | None = None
    unit: str | None = None
    status: str | None = None
    severity: str | None = None
    observed_at: str | None = None
    properties: dict[str, Any] = Field(default_factory=dict)


class FeatureCollection(BaseModel):
    meta: ApiMeta
    features: list[EarthFeature]
