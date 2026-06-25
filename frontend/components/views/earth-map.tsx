"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import maplibregl from "maplibre-gl";
import { useEffect, useLayoutEffect, useRef } from "react";
import { layerColors } from "@/lib/layers";
import {
  createTemperatureRaster,
  createWindRaster,
  createPopulationRaster,
  RASTER_BOUNDS,
} from "@/lib/rasters";
import type { EarthFeature } from "@/types/earth";

const HEATMAP_LAYERS: Array<"population" | "weather" | "wind"> = [
  "population",
  "weather",
  "wind",
];

const RASTER_COORDS: [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
] = [
  [RASTER_BOUNDS.west, RASTER_BOUNDS.north],
  [RASTER_BOUNDS.east, RASTER_BOUNDS.north],
  [RASTER_BOUNDS.east, RASTER_BOUNDS.south],
  [RASTER_BOUNDS.west, RASTER_BOUNDS.south],
];

type RasterLayerConfig = {
  sourceId: string;
  layerId: string;
  opacity: number;
};

const RASTER_LAYERS: RasterLayerConfig[] = [
  { sourceId: "weather-raster", layerId: "weather-raster-layer", opacity: 0.82 },
  { sourceId: "wind-raster", layerId: "wind-raster-layer", opacity: 0.75 },
  {
    sourceId: "population-raster",
    layerId: "population-raster-layer",
    opacity: 0.78,
  },
];

/**
 * Generate a tiny transparent PNG using the browser's own canvas encoder.
 * Called once inside setupHeatmaps (runs in useEffect — document is always
 * available). This is safer than a hardcoded base64 string that can be
 * subtly corrupted and cause MapLibre's image decoder to throw.
 */
function makePlaceholderRaster(): string {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 2;
  return c.toDataURL("image/png");
}

function setupRasterLayer(map: maplibregl.Map, config: RasterLayerConfig): void {
  const { sourceId, layerId, opacity } = config;

  if (!map.getSource(sourceId)) {
    map.addSource(sourceId, {
      type: "image",
      url: makePlaceholderRaster(),
      coordinates: RASTER_COORDS,
    });
  }
  if (!map.getLayer(layerId)) {
    map.addLayer({
      id: layerId,
      type: "raster",
      source: sourceId,
      layout: { visibility: "none" },
      paint: {
        "raster-opacity": opacity,
        "raster-resampling": "linear",
      },
    });
  }
}

function updateRasterLayer(
  map: maplibregl.Map,
  sourceId: string,
  layerId: string,
  features: EarthFeature[],
  createFn: (f: EarthFeature[]) => string | null,
): void {
  if (!map.getLayer(layerId)) return;

  if (features.length === 0) {
    map.setLayoutProperty(layerId, "visibility", "none");
    return;
  }

  const rasterURL = createFn(features);
  if (!rasterURL) {
    map.setLayoutProperty(layerId, "visibility", "none");
    return;
  }

  (
    map.getSource(sourceId) as maplibregl.ImageSource | undefined
  )?.updateImage({
    url: rasterURL,
    coordinates: RASTER_COORDS,
  } as Parameters<maplibregl.ImageSource["updateImage"]>[0]);
  map.setLayoutProperty(layerId, "visibility", "visible");
}

/** Idempotently add all map sources + layers. */
function setupHeatmaps(map: maplibregl.Map): void {
  try {
    for (const config of RASTER_LAYERS) {
      setupRasterLayer(map, config);
    }
  } catch (err) {
    console.warn("[EchoLens] setupHeatmaps failed:", err);
  }
}

/** Push latest data into every layer source. */
function updateHeatmaps(map: maplibregl.Map, features: EarthFeature[]): void {
  const popFeatures = features.filter((f) => f.layer === "population");
  const weatherFeatures = features.filter((f) => f.layer === "weather");
  const windFeatures = features.filter((f) => f.layer === "wind");

  updateRasterLayer(
    map,
    "weather-raster",
    "weather-raster-layer",
    weatherFeatures,
    createTemperatureRaster,
  );
  updateRasterLayer(
    map,
    "wind-raster",
    "wind-raster-layer",
    windFeatures,
    createWindRaster,
  );
  updateRasterLayer(
    map,
    "population-raster",
    "population-raster-layer",
    popFeatures,
    createPopulationRaster,
  );
}

export function EarthMap({
  focus,
  features,
  onSelect,
}: {
  focus: { lat: number; lon: number };
  features: EarthFeature[];
  onSelect: (feature: EarthFeature) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const mapLoadedRef = useRef(false);
  const markerRef = useRef<maplibregl.Marker[]>([]);

  const featuresRef = useRef(features);
  useLayoutEffect(() => {
    featuresRef.current = features;
  });

  // ── Initialize map ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: [focus.lon, focus.lat],
      zoom: 1.4,
      style: {
        version: 8,
        sources: {
          osm: {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            attribution: "OpenStreetMap contributors",
          },
        },
        layers: [{ id: "osm", type: "raster", source: "osm" }],
      },
    });

    mapRef.current = map;
    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "bottom-right",
    );

    map.on("load", () => {
      mapLoadedRef.current = true;
      setupHeatmaps(map);
      updateHeatmaps(map, featuresRef.current);
    });

    return () => {
      mapLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Fly to focus ─────────────────────────────────────────────────────────────
  useEffect(() => {
    mapRef.current?.flyTo({
      center: [focus.lon, focus.lat],
      zoom: 3,
      essential: true,
    });
  }, [focus]);

  // ── Update layers when features change ──────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (mapLoadedRef.current) {
      setupHeatmaps(map);
      updateHeatmaps(map, features);
    }

    // Markers for non-heatmap layers
    markerRef.current.forEach((m) => m.remove());
    markerRef.current = [];

    const markerFeatures = features.filter(
      (f) =>
        !HEATMAP_LAYERS.includes(f.layer as "population" | "weather" | "wind"),
    );

    markerRef.current = markerFeatures
      .filter((f) => f.coordinates)
      .slice(0, 600)
      .map((feature) => {
        const el = document.createElement("button");
        el.className = `map-marker ${feature.layer}`;
        el.style.background = layerColors[feature.layer];
        el.type = "button";
        el.ariaLabel = feature.title;
        el.addEventListener("click", () => onSelect(feature));

        return new maplibregl.Marker({ element: el })
          .setLngLat([feature.coordinates!.lon, feature.coordinates!.lat])
          .addTo(map);
      });
  }, [features, onSelect]);

  return (
    <div ref={containerRef} className="map-canvas" aria-label="2D Earth map" />
  );
}
