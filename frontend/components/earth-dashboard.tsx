"use client";

import {
  Activity,
  AlertTriangle,
  Flame,
  Globe2,
  Layers3,
  Map,
  Search,
  ShieldCheck,
  Wind,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AirQualityMap } from "@/components/views/air-quality-map";
import { EarthMap } from "@/components/views/earth-map";
import { FeaturePanel } from "@/components/feature-panel";
import {
  getAirQuality,
  getClimate,
  getFires,
  getHealth,
  getLayers,
  getNaturalEvents,
  getPopulation,
  getWeather,
  getWind,
} from "@/lib/api";
import { defaultEnabledLayers, layerColors, layerLabels } from "@/lib/layers";
import type {
  EarthFeature,
  FeatureCollection,
  LayerId,
  ViewMode,
} from "@/types/earth";

type LayerCollections = Partial<Record<LayerId, FeatureCollection>>;

const EarthGlobe = dynamic(
  () =>
    import("@/components/views/earth-globe").then(
      (module) => module.EarthGlobe,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="globe-loading">Initializing orbital renderer</div>
    ),
  },
);

const coordinatesPattern = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;

export function EarthDashboard() {
  const [viewMode, setViewMode] = useState<ViewMode>("3d");
  const [enabledLayers, setEnabledLayers] = useState(defaultEnabledLayers);
  const [eventStatus, setEventStatus] = useState<"open" | "closed" | "all">(
    "open",
  );
  const [selectedFeature, setSelectedFeature] = useState<EarthFeature | null>(
    null,
  );
  const [searchValue, setSearchValue] = useState("31.9539, 35.9106");
  const [focus, setFocus] = useState({ lat: 31.9539, lon: 35.9106 });

  const health = useQuery({ queryKey: ["health"], queryFn: getHealth });
  const layers = useQuery({ queryKey: ["layers"], queryFn: getLayers });
  const naturalEvents = useQuery({
    queryKey: ["natural-events", eventStatus],
    queryFn: () => getNaturalEvents(eventStatus),
  });
  const fires = useQuery({ queryKey: ["fires"], queryFn: getFires });
  const airQuality = useQuery({
    queryKey: ["air-quality"],
    queryFn: getAirQuality,
  });
  const climate = useQuery({
    queryKey: ["climate", focus.lat, focus.lon],
    queryFn: () => getClimate(focus.lat, focus.lon),
  });
  const population = useQuery({
    queryKey: ["population"],
    queryFn: getPopulation,
  });
  const weather = useQuery({ queryKey: ["weather"], queryFn: getWeather });
  const wind = useQuery({ queryKey: ["wind"], queryFn: getWind });

  // Memoize so that visibleFeatures (and downstream effects) only recompute
  // when actual query data changes, not on every EarthDashboard re-render.
  const collections = useMemo<LayerCollections>(
    () => ({
      natural_events: naturalEvents.data,
      fires: fires.data,
      air_quality: airQuality.data,
      climate: climate.data,
      population: population.data,
      weather: weather.data,
      wind: wind.data,
    }),
    [
      naturalEvents.data,
      fires.data,
      airQuality.data,
      climate.data,
      population.data,
      weather.data,
      wind.data,
    ],
  );

  const visibleFeatures = useMemo(() => {
    return Object.entries(collections).flatMap(([layerId, collection]) => {
      if (!collection || !enabledLayers[layerId as LayerId]) {
        return [];
      }
      return collection.features;
    });
  }, [collections, enabledLayers]);

  const loadingCount = [
    naturalEvents,
    fires,
    airQuality,
    climate,
    population,
    weather,
    wind,
  ].filter((query) => query.isLoading).length;
  const issueMessages = Object.values(collections)
    .map((collection) => collection?.meta)
    .filter((meta) => meta?.missing_key || meta?.stale || meta?.message);

  const handleSearch = useCallback(() => {
    const match = searchValue.match(coordinatesPattern);
    if (!match) {
      return;
    }

    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return;
    }

    setFocus({ lat, lon });
  }, [searchValue]);

  const toggleLayer = useCallback((layerId: LayerId) => {
    setEnabledLayers((current) => ({
      ...current,
      [layerId]: !current[layerId],
    }));
  }, []);

  return (
    <main className="shell">
      <section className="mission-strip">
        <div>
          <p className="eyebrow">Earth systems observatory</p>
          <h1>EchoLens</h1>
        </div>
        <div className="health-badges" aria-label="System health">
          <span className={health.data?.ok ? "badge good" : "badge muted"}>
            <ShieldCheck size={16} />
            API {health.data?.ok ? "online" : "checking"}
          </span>
          <span className="badge">
            <Activity size={16} />
            {visibleFeatures.length.toLocaleString()} signals
          </span>
          <span className={issueMessages.length ? "badge warn" : "badge good"}>
            <AlertTriangle size={16} />
            {issueMessages.length
              ? `${issueMessages.length} notices`
              : "clean feed"}
          </span>
        </div>
      </section>

      <section className="command-grid">
        <aside className="control-rail" aria-label="Earth data controls">
          <div className="control-block">
            <label className="control-label" htmlFor="search">
              <Search size={16} />
              Focus coordinates
            </label>
            <div className="search-row">
              <input
                id="search"
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    handleSearch();
                  }
                }}
                placeholder="lat, lon"
              />
              <button
                type="button"
                onClick={handleSearch}
                aria-label="Focus coordinates"
              >
                <Search size={16} />
              </button>
            </div>
          </div>

          <div className="segmented" aria-label="View mode">
            <button
              className={viewMode === "3d" ? "active" : ""}
              type="button"
              onClick={() => setViewMode("3d")}
            >
              <Globe2 size={17} />
              3D
            </button>
            <button
              className={viewMode === "2d" ? "active" : ""}
              type="button"
              onClick={() => setViewMode("2d")}
            >
              <Map size={17} />
              2D
            </button>
          </div>

          <div className="control-block">
            <div className="control-label">
              <Layers3 size={16} />
              Layers
            </div>
            <div className="layer-list">
              {(layers.data ?? []).map((layer) => (
                <button
                  key={layer.id}
                  type="button"
                  className={
                    enabledLayers[layer.id]
                      ? "layer-toggle enabled"
                      : "layer-toggle"
                  }
                  onClick={() => toggleLayer(layer.id)}
                >
                  <span
                    className="swatch"
                    style={{ backgroundColor: layerColors[layer.id] }}
                  />
                  <span>
                    <strong>{layer.label}</strong>
                    <small>
                      {layer.status === "needs_key"
                        ? "Needs key"
                        : layer.source}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="control-block">
            <div className="control-label">
              <Flame size={16} />
              Event state
            </div>
            <div className="filter-row">
              {(["open", "all", "closed"] as const).map((status) => (
                <button
                  key={status}
                  className={eventStatus === status ? "active" : ""}
                  type="button"
                  onClick={() => setEventStatus(status)}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="signal-stack">
            <Metric
              icon={<Flame size={18} />}
              label="Fire detections"
              value={fires.data?.features.length ?? 0}
            />
            <Metric
              icon={<Wind size={18} />}
              label="Pollution stations"
              value={airQuality.data?.features.length ?? 0}
            />
            <Metric
              icon={<Activity size={18} />}
              label="Natural events"
              value={naturalEvents.data?.features.length ?? 0}
            />
            <Metric
              icon={<Globe2 size={18} />}
              label="Temp stations"
              value={weather.data?.features.length ?? 0}
            />
            <Metric
              icon={<Wind size={18} />}
              label="Wind stations"
              value={wind.data?.features.length ?? 0}
            />
          </div>
        </aside>

        <section className="viewport-wrap">
          <div className="viewport-topbar">
            <div>
              <p>{viewMode === "3d" ? "Orbital globe" : "Tactical map"}</p>
              <strong>
                {loadingCount
                  ? `Loading ${loadingCount} feeds`
                  : "Live layer composite"}
              </strong>
            </div>
            <div className="legend">
              {(Object.keys(layerLabels) as LayerId[]).map((layerId) => (
                <span key={layerId}>
                  <i style={{ backgroundColor: layerColors[layerId] }} />
                  {layerLabels[layerId]}
                </span>
              ))}
            </div>
          </div>

          <div className="earth-viewport">
            {viewMode === "3d" ? (
              <EarthGlobe
                focus={focus}
                features={visibleFeatures}
                onSelect={setSelectedFeature}
              />
            ) : (
              <EarthMap
                focus={focus}
                features={visibleFeatures}
                onSelect={setSelectedFeature}
              />
            )}
          </div>

          <AirQualityMap collections={collections} />
        </section>

        <FeaturePanel
          selectedFeature={selectedFeature}
          notices={issueMessages}
          onClose={() => setSelectedFeature(null)}
        />
      </section>
    </main>
  );
}

function Metric({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="metric">
      {icon}
      <span>{label}</span>
      <strong>{value.toLocaleString()}</strong>
    </div>
  );
}
