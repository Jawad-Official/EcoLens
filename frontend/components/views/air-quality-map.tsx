"use client";

import { layerColors } from "@/lib/layers";
import type { FeatureCollection, LayerId } from "@/types/earth";

export function AirQualityMap({ collections }: { collections: Partial<Record<LayerId, FeatureCollection>> }) {
  const populationTotal = collections.population?.features.reduce((sum, feature) => {
    return sum + (typeof feature.value === "number" ? feature.value : 0);
  }, 0);
  const climate = collections.climate?.features[0]?.properties ?? {};

  return (
    <div className="earth-readout">
      <div>
        <span>Population feed</span>
        <strong>{populationTotal ? populationTotal.toLocaleString() : "Loading"}</strong>
      </div>
      <div>
        <span>Air quality</span>
        <strong>{collections.air_quality?.features.length ?? 0} stations</strong>
      </div>
      <div>
        <span>Climate sample</span>
        <strong>{Object.keys(climate).length ? Object.keys(climate).join(" / ") : "Pending"}</strong>
      </div>
      <div className="mini-spectrum" aria-label="Layer color spectrum">
        {(Object.keys(layerColors) as LayerId[]).map((layerId) => (
          <i key={layerId} style={{ backgroundColor: layerColors[layerId] }} />
        ))}
      </div>
    </div>
  );
}

