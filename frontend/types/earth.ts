export type LayerId =
  | "population"
  | "fires"
  | "air_quality"
  | "climate"
  | "natural_events"
  | "weather"
  | "wind";
export type ViewMode = "2d" | "3d";

export type LayerStatus = "available" | "needs_key" | "degraded";

export type Layer = {
  id: LayerId;
  label: string;
  description: string;
  status: LayerStatus;
  source: string;
  requires_key: boolean;
};

export type ApiMeta = {
  source: string;
  cached: boolean;
  stale: boolean;
  missing_key: boolean;
  message: string | null;
};

export type EarthFeature = {
  id: string;
  layer: LayerId;
  title: string;
  coordinates: { lat: number; lon: number } | null;
  value: number | string | null;
  unit: string | null;
  status: string | null;
  severity: string | null;
  observed_at: string | null;
  properties: Record<string, unknown>;
};

export type FeatureCollection = {
  meta: ApiMeta;
  features: EarthFeature[];
};

export type HealthResponse = {
  ok: boolean;
  configured_keys: Record<string, boolean>;
  cache_db: string;
};
