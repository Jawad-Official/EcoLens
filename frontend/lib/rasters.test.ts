import { describe, expect, it } from "vitest";
import {
  RASTER_WIDTH,
  RASTER_HEIGHT,
  RASTER_BOUNDS,
  createTemperatureRaster,
} from "@/lib/rasters";
import type { EarthFeature } from "@/types/earth";

describe("rasters", () => {
  it("exports shared constants", () => {
    expect(RASTER_WIDTH).toBe(720);
    expect(RASTER_HEIGHT).toBe(360);
    expect(RASTER_BOUNDS.north).toBe(85);
  });

  it("returns null when raster generation has insufficient data", () => {
    expect(createTemperatureRaster([])).toBeNull();
    const single: EarthFeature = {
      id: "1",
      layer: "weather",
      title: "test",
      coordinates: { lat: 0, lon: 0 },
      properties: { weight: 0.5 },
    };
    expect(createTemperatureRaster([single])).toBeNull();
  });
});
