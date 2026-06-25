import type { FeatureCollection, HealthResponse, Layer } from "@/types/earth";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: 60 },
  });

  if (!response.ok) {
    throw new Error(`EchoLens API returned ${response.status} for ${path}`);
  }

  return response.json() as Promise<T>;
}

export function getHealth() {
  return getJson<HealthResponse>("/health");
}

export async function getLayers() {
  const payload = await getJson<{ layers: Layer[] }>("/api/layers");
  return payload.layers;
}

export function getNaturalEvents(status: "open" | "closed" | "all") {
  return getJson<FeatureCollection>(
    `/api/events/natural?status=${status}&limit=100`,
  );
}

export function getFires() {
  return getJson<FeatureCollection>("/api/fires?days=1");
}

export function getAirQuality() {
  return getJson<FeatureCollection>("/api/air-quality?limit=150");
}

export function getClimate(lat: number, lon: number) {
  return getJson<FeatureCollection>(`/api/climate?lat=${lat}&lon=${lon}`);
}

export function getPopulation() {
  return getJson<FeatureCollection>("/api/population");
}

export function getWeather() {
  return getJson<FeatureCollection>("/api/weather");
}

export function getWind() {
  return getJson<FeatureCollection>("/api/wind");
}
