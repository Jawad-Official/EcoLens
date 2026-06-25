"use client";

import "cesium/Build/Cesium/Widgets/widgets.css";
import { useEffect, useRef, useState } from "react";
import {
  Cartesian3,
  Color,
  Ion,
  ImageryLayer as CesiumImageryLayer,
  Rectangle,
  SingleTileImageryProvider,
  Viewer as CesiumViewer,
} from "cesium";
import {
  Entity,
  Viewer as ResiumViewer,
  type CesiumComponentRef,
} from "resium";
import { layerColors } from "@/lib/layers";
import {
  createTemperatureRaster,
  createWindRaster,
  createPopulationRaster,
  RASTER_WIDTH,
  RASTER_HEIGHT,
} from "@/lib/rasters";
import type { EarthFeature } from "@/types/earth";
import { EarthGlobeError } from "./earth-globe-error";

if (typeof window !== "undefined") {
  (window as any).CESIUM_BASE_URL = "/cesium/";
  const token = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN;
  if (token) Ion.defaultAccessToken = token;
}

// Layers rendered as imagery overlays (not as Entity dots)
const GLOBE_RASTER_LAYERS = new Set(["weather", "wind", "population"]);

// Bounding rectangle that matches the rasters (poles excluded to match grid)
const GLOBE_RECT = Rectangle.fromDegrees(-180, -85, 180, 85);

interface EarthGlobeProps {
  focus: { lat: number; lon: number };
  features: EarthFeature[];
  onSelect: (feature: EarthFeature) => void;
}

function entityColor(feature: EarthFeature): Color {
  return Color.fromCssColorString(layerColors[feature.layer]);
}

function entitySize(feature: EarthFeature): number {
  if (feature.layer === "fires") return 10;
  if (feature.layer === "air_quality") return 7;
  return 6;
}

export function EarthGlobe({ focus, features, onSelect }: EarthGlobeProps) {
  const viewerRef = useRef<CesiumComponentRef<CesiumViewer>>(null);
  const [error, setError] = useState<Error | null>(null);

  // Track the three active imagery layers so we can remove/replace them
  const weatherLayerRef = useRef<CesiumImageryLayer | null>(null);
  const windLayerRef = useRef<CesiumImageryLayer | null>(null);
  const popLayerRef = useRef<CesiumImageryLayer | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as any).CESIUM_BASE_URL = "/cesium/";
    }
  }, []);

  // ── Camera ────────────────────────────────────────────────────────────────
  useEffect(() => {
    try {
      if (viewerRef.current?.cesiumElement) {
        viewerRef.current.cesiumElement.camera.flyTo({
          destination: Cartesian3.fromDegrees(focus.lon, focus.lat, 7_000_000),
          duration: 1.2,
        });
      }
    } catch (err) {
      console.error("Camera update error:", err);
    }
  }, [focus.lat, focus.lon]);

  // ── Raster imagery overlays ───────────────────────────────────────────────
  useEffect(() => {
    const viewer = viewerRef.current?.cesiumElement;
    if (!viewer || viewer.isDestroyed()) return;

    const layers = viewer.imageryLayers;

    /** Replace one tracked layer slot with a new raster URL (or remove it). */
    function applyRaster(
      ref: React.MutableRefObject<CesiumImageryLayer | null>,
      url: string | null,
      alpha: number,
    ) {
      // Remove previous layer for this slot
      if (ref.current) {
        try {
          layers.remove(ref.current, true);
        } catch {
          /* already gone */
        }
        ref.current = null;
      }
      if (!url || viewer!.isDestroyed()) return;
      try {
        const provider = new SingleTileImageryProvider({
          url,
          rectangle: GLOBE_RECT,
          tileWidth: RASTER_WIDTH,
          tileHeight: RASTER_HEIGHT,
        });
        const layer = layers.addImageryProvider(provider);
        layer.alpha = alpha;
        ref.current = layer;
      } catch (err) {
        console.warn("[EchoLens] Imagery layer error:", err);
      }
    }

    const weatherFeatures = features.filter((f) => f.layer === "weather");
    const windFeatures = features.filter((f) => f.layer === "wind");
    const popFeatures = features.filter((f) => f.layer === "population");

    applyRaster(
      weatherLayerRef,
      weatherFeatures.length > 0
        ? createTemperatureRaster(weatherFeatures)
        : null,
      0.82,
    );
    applyRaster(
      windLayerRef,
      windFeatures.length > 0 ? createWindRaster(windFeatures) : null,
      0.75,
    );
    applyRaster(
      popLayerRef,
      popFeatures.length > 0 ? createPopulationRaster(popFeatures) : null,
      0.78,
    );

    // Cleanup on unmount
    return () => {
      if (viewer.isDestroyed()) return;
      [weatherLayerRef, windLayerRef, popLayerRef].forEach((ref) => {
        if (ref.current) {
          try {
            layers.remove(ref.current, true);
          } catch {
            /* ignore */
          }
          ref.current = null;
        }
      });
    };
  }, [features]);

  if (error) return <EarthGlobeError error={error} />;

  return (
    <ResiumViewer
      ref={viewerRef}
      full
      homeButton={false}
      timeline={false}
      animation={false}
      geocoder={false}
      baseLayerPicker={false}
      sceneModePicker={false}
      navigationHelpButton={false}
      infoBox={false}
      selectionIndicator={false}
    >
      {/* Only render non-raster layers as Entity dots */}
      {features
        .filter((f) => f.coordinates && !GLOBE_RASTER_LAYERS.has(f.layer))
        .slice(0, 1000)
        .map((feature) => {
          try {
            return (
              <Entity
                key={`${feature.layer}-${feature.id}`}
                name={feature.title}
                position={Cartesian3.fromDegrees(
                  feature.coordinates!.lon,
                  feature.coordinates!.lat,
                )}
                point={{
                  pixelSize: entitySize(feature),
                  color: entityColor(feature),
                  outlineColor: Color.BLACK.withAlpha(0.5),
                  outlineWidth: 1,
                }}
                onClick={() => onSelect(feature)}
              />
            );
          } catch {
            return null;
          }
        })}
    </ResiumViewer>
  );
}
