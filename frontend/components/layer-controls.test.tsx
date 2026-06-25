import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { EarthDashboard } from "@/components/earth-dashboard";

vi.mock("@/components/views/earth-globe", () => ({
  EarthGlobe: () => <div>Mock globe</div>,
}));

vi.mock("@/components/views/earth-map", () => ({
  EarthMap: () => <div aria-label="2D Earth map">Mock map</div>,
}));

vi.mock("@/lib/api", () => ({
  getHealth: async () => ({
    ok: true,
    configured_keys: {},
    cache_db: ".cache/test.sqlite3",
  }),
  getLayers: async () => [
    {
      id: "fires",
      label: "Active Fires",
      description: "Fire detections",
      status: "needs_key",
      source: "NASA FIRMS",
      requires_key: true,
    },
  ],
  getNaturalEvents: async () => ({
    meta: baseMeta("NASA EONET"),
    features: [],
  }),
  getFires: async () => ({ meta: baseMeta("NASA FIRMS"), features: [] }),
  getAirQuality: async () => ({ meta: baseMeta("OpenAQ"), features: [] }),
  getClimate: async () => ({ meta: baseMeta("NASA POWER"), features: [] }),
  getPopulation: async () => ({ meta: baseMeta("World Bank"), features: [] }),
  getWeather: async () => ({ meta: baseMeta("Open-Meteo"), features: [] }),
  getWind: async () => ({ meta: baseMeta("Open-Meteo"), features: [] }),
}));

function baseMeta(source: string) {
  return {
    source,
    cached: false,
    stale: false,
    missing_key: false,
    message: null,
  };
}

describe("EarthDashboard", () => {
  it("renders layer controls", async () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <EarthDashboard />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Active Fires")).toBeInTheDocument();
  });
});
