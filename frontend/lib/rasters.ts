/**
 * Shared raster-generation utilities used by both the 2-D MapLibre map and
 * the 3-D Cesium globe.  Every function returns a PNG data-URL (or null on
 * failure) that can be fed to MapLibre's ImageSource.updateImage() or
 * Cesium's SingleTileImageryProvider.
 *
 * All canvas work is guarded with `typeof document` checks so the module is
 * safe to import during Next.js server-side rendering.
 */

import type { EarthFeature } from "@/types/earth";

export const RASTER_WIDTH = 720;
export const RASTER_HEIGHT = 360;
export const RASTER_BOUNDS = {
  west: -180,
  east: 180,
  north: 85,
  south: -85,
} as const;

// ── Colour helpers ────────────────────────────────────────────────────────────

type RGB = [number, number, number];
type Stop = [number, RGB];

function lerpStops(stops: Stop[], w: number): RGB {
  if (w <= stops[0][0]) return stops[0][1];
  const last = stops[stops.length - 1];
  if (w >= last[0]) return last[1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [w0, c0] = stops[i];
    const [w1, c1] = stops[i + 1];
    if (w >= w0 && w <= w1) {
      const t = (w - w0) / (w1 - w0);
      return [
        Math.round(c0[0] + t * (c1[0] - c0[0])),
        Math.round(c0[1] + t * (c1[1] - c0[1])),
        Math.round(c0[2] + t * (c1[2] - c0[2])),
      ];
    }
  }
  return last[1];
}

// Temperature: dark-blue (−50 °C / weight 0.05) → cyan → green (0 °C / 0.5)
//              → orange → red (+50 °C / 1.0)
const TEMP_STOPS: Stop[] = [
  [0.05, [29, 78, 216]],
  [0.2, [56, 132, 255]],
  [0.35, [6, 182, 212]],
  [0.5, [34, 197, 94]],
  [0.65, [234, 179, 8]],
  [0.82, [249, 115, 22]],
  [1.0, [220, 38, 38]],
];

// Population density: faint gold → amber → deep burgundy (applied after kernel blur)
const POP_STOPS: Stop[] = [
  [0.0, [255, 244, 210]],
  [0.18, [255, 215, 100]],
  [0.42, [255, 155, 45]],
  [0.68, [225, 75, 35]],
  [1.0, [115, 18, 45]],
];

// Wind: pale-blue (calm) → sky-blue → green → yellow → orange → red (storm)
const WIND_STOPS: Stop[] = [
  [0.05, [186, 230, 253]],
  [0.2, [56, 189, 248]],
  [0.4, [34, 197, 94]],
  [0.6, [234, 179, 8]],
  [0.8, [249, 115, 22]],
  [1.0, [220, 38, 38]],
];

export const tempColor = (w: number): RGB => lerpStops(TEMP_STOPS, w);
export const windColor = (w: number): RGB => lerpStops(WIND_STOPS, w);
export const popColor = (w: number): RGB => lerpStops(POP_STOPS, w);

// ── Bilinear interpolation raster ─────────────────────────────────────────────

/**
 * Internal workhorse.  Builds a 720×360 PNG by bilinearly interpolating the
 * `weight` property of each feature across the regular lat/lon grid.
 * Produces a smooth, gap-free colour field — identical to professional
 * weather-map overlays.
 */
function bilinearRaster(
  features: EarthFeature[],
  colorFn: (w: number) => RGB,
  alpha = 185,
): string | null {
  if (features.length < 4 || typeof document === "undefined") return null;

  const wMap = new Map<string, number>();
  const latSet = new Set<number>();
  const lonSet = new Set<number>();

  for (const f of features) {
    if (!f.coordinates) continue;
    const w =
      typeof f.properties?.weight === "number" ? f.properties.weight : 0.5;
    wMap.set(`${f.coordinates.lat},${f.coordinates.lon}`, w);
    latSet.add(f.coordinates.lat);
    lonSet.add(f.coordinates.lon);
  }

  const lats = [...latSet].sort((a, b) => a - b);
  const lons = [...lonSet].sort((a, b) => a - b);
  if (lats.length < 2 || lons.length < 2) return null;

  const latStep = lats[1] - lats[0];
  const lonStep = lons[1] - lons[0];

  const W = RASTER_WIDTH;
  const H = RASTER_HEIGHT;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let py = 0; py < H; py++) {
    for (let col = 0; col < W; col++) {
      const lon = (col / W) * 360 - 180;
      const lat = 90 - (py / H) * 180;

      const cLat = Math.max(lats[0], Math.min(lats[lats.length - 1], lat));
      const cLon = Math.max(lons[0], Math.min(lons[lons.length - 1], lon));

      const li = Math.max(
        0,
        Math.min(lats.length - 2, Math.floor((cLat - lats[0]) / latStep)),
      );
      const loi = Math.max(
        0,
        Math.min(lons.length - 2, Math.floor((cLon - lons[0]) / lonStep)),
      );

      const lat0 = lats[li];
      const lat1 = lats[li + 1];
      const lon0 = lons[loi];
      const lon1 = lons[loi + 1];
      const tLat = (cLat - lat0) / (lat1 - lat0);
      const tLon = (cLon - lon0) / (lon1 - lon0);

      const w00 = wMap.get(`${lat0},${lon0}`) ?? 0.5;
      const w01 = wMap.get(`${lat0},${lon1}`) ?? 0.5;
      const w10 = wMap.get(`${lat1},${lon0}`) ?? 0.5;
      const w11 = wMap.get(`${lat1},${lon1}`) ?? 0.5;

      const weight =
        (1 - tLat) * (1 - tLon) * w00 +
        (1 - tLat) * tLon * w01 +
        tLat * (1 - tLon) * w10 +
        tLat * tLon * w11;

      const [r, g, b] = colorFn(weight);
      const i = (py * W + col) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = alpha;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

/**
 * 720×360 bilinearly-interpolated temperature raster.
 * Colour scale: dark-blue (cold) → cyan → green → orange → red (hot).
 */
export function createTemperatureRaster(
  features: EarthFeature[],
): string | null {
  return bilinearRaster(features, tempColor, 185);
}

/**
 * 720×360 bilinearly-interpolated wind-speed raster.
 * Colour scale: pale-blue (calm) → green → yellow → orange → red (storm).
 */
export function createWindRaster(features: EarthFeature[]): string | null {
  return bilinearRaster(features, windColor, 175);
}

// ── Population canvas heatmap ─────────────────────────────────────────────────

/** Gaussian splat into a density grid (kernel-density estimation). */
function splatGaussian(
  density: Float32Array,
  W: number,
  H: number,
  cx: number,
  cy: number,
  sigma: number,
  strength: number,
): void {
  const radius = Math.ceil(sigma * 2.5);
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(H - 1, Math.ceil(cy + radius));
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(W - 1, Math.ceil(cx + radius));
  const inv2s2 = 1 / (2 * sigma * sigma);

  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      density[y * W + x] += strength * Math.exp(-(dx * dx + dy * dy) * inv2s2);
    }
  }
}

/**
 * 720×360 population heatmap via kernel-density estimation.
 *
 * Each city splats a Gaussian into a density grid; the grid is normalized
 * and colour-mapped once. This avoids the blown-out highlights caused by
 * per-point additive `lighter` compositing over 500 overlapping cities.
 */
export function createPopulationRaster(
  features: EarthFeature[],
): string | null {
  if (!features.length || typeof document === "undefined") return null;

  const W = RASTER_WIDTH;
  const H = RASTER_HEIGHT;
  const density = new Float32Array(W * H);

  for (const f of features) {
    if (!f.coordinates) continue;
    const weight =
      typeof f.properties?.weight === "number" ? f.properties.weight : 0;
    if (weight < 0.08) continue;

    const px = ((f.coordinates.lon + 180) / 360) * W;
    const py = ((90 - f.coordinates.lat) / 180) * H;

    const sigma = 2.2 + 5.5 * Math.pow(weight, 0.8);
    const strength = Math.pow(weight, 1.35);
    splatGaussian(density, W, H, px, py, sigma, strength);
  }

  const peaks: number[] = [];
  for (let i = 0; i < density.length; i++) {
    if (density[i] > 0) peaks.push(density[i]);
  }
  if (!peaks.length) return null;

  peaks.sort((a, b) => a - b);
  const normCap = peaks[Math.floor(peaks.length * 0.96)] || peaks[peaks.length - 1];

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(W, H);
  const d = img.data;

  for (let i = 0; i < W * H; i++) {
    const norm = Math.min(1, density[i] / normCap);
    if (norm < 0.04) continue;

    const t = Math.pow(norm, 0.72);
    const [r, g, b] = popColor(t);
    const alpha = Math.round(35 + 175 * Math.pow(norm, 0.55));
    const j = i * 4;
    d[j] = r;
    d[j + 1] = g;
    d[j + 2] = b;
    d[j + 3] = alpha;
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}
