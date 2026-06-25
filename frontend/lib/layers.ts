import type { LayerId } from "@/types/earth";

export const layerColors: Record<LayerId, string> = {
  population: "#f4d35e",
  fires: "#ff4f2e",
  air_quality: "#7bdff2",
  climate: "#6ee7a8",
  natural_events: "#f7a8b8",
  weather: "#a78bfa",
  wind: "#22d3ee",
};

export const layerLabels: Record<LayerId, string> = {
  population: "Population",
  fires: "Fires",
  air_quality: "Pollution",
  climate: "Climate",
  natural_events: "Events",
  weather: "Weather",
  wind: "Wind",
};

export const defaultEnabledLayers: Record<LayerId, boolean> = {
  population: true,
  fires: true,
  air_quality: true,
  climate: true,
  natural_events: true,
  weather: true,
  wind: true,
};
