import math
from typing import Any

import httpx

from app.config import Settings
from app.models import ApiMeta, Coordinates, EarthFeature, FeatureCollection
from app.services.cache import ResponseCache
from app.services.http import cached_get_json

WORLD_BANK_POPULATION_URL = (
    "https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL"
)

# Records per page — 500 is the World Bank API maximum.
_PER_PAGE = 500

# ISO3 → (lat, lon) country centroids
COUNTRY_CENTROIDS: dict[str, tuple[float, float]] = {
    "AFG": (33.93, 67.71),
    "ALB": (41.15, 20.17),
    "DZA": (28.03, 1.66),
    "AGO": (-11.20, 17.87),
    "ARG": (-38.42, -63.62),
    "ARM": (40.07, 45.04),
    "AUS": (-25.27, 133.78),
    "AUT": (47.52, 14.55),
    "AZE": (40.14, 47.58),
    "BGD": (23.68, 90.36),
    "BLR": (53.71, 27.95),
    "BEL": (50.50, 4.47),
    "BEN": (9.31, 2.32),
    "BTN": (27.51, 90.43),
    "BOL": (-16.29, -63.59),
    "BIH": (43.92, 17.68),
    "BWA": (-22.33, 24.68),
    "BRA": (-14.24, -51.93),
    "BGR": (42.73, 25.49),
    "BFA": (12.36, -1.56),
    "BDI": (-3.37, 29.92),
    "KHM": (12.57, 104.99),
    "CMR": (7.37, 12.35),
    "CAN": (56.13, -106.35),
    "CAF": (6.61, 20.94),
    "TCD": (15.45, 18.73),
    "CHL": (-35.68, -71.54),
    "CHN": (35.86, 104.20),
    "COL": (4.57, -74.30),
    "COD": (-4.04, 21.76),
    "COG": (-0.23, 15.83),
    "CRI": (9.75, -83.75),
    "CIV": (7.54, -5.55),
    "HRV": (45.10, 15.20),
    "CUB": (21.52, -77.78),
    "CYP": (35.13, 33.43),
    "CZE": (49.82, 15.47),
    "DNK": (56.26, 9.50),
    "DJI": (11.83, 42.59),
    "DOM": (18.74, -70.16),
    "ECU": (-1.83, -78.18),
    "EGY": (26.82, 30.80),
    "SLV": (13.79, -88.90),
    "ERI": (15.18, 39.78),
    "EST": (58.60, 25.01),
    "SWZ": (-26.52, 31.47),
    "ETH": (9.15, 40.49),
    "FIN": (61.92, 25.75),
    "FRA": (46.23, 2.21),
    "GAB": (-0.80, 11.61),
    "GMB": (13.44, -15.31),
    "GEO": (42.32, 43.36),
    "DEU": (51.17, 10.45),
    "GHA": (7.95, -1.02),
    "GRC": (39.07, 21.82),
    "GTM": (15.78, -90.23),
    "GIN": (9.95, -11.62),
    "GNB": (11.80, -15.18),
    "GUY": (4.86, -58.93),
    "HTI": (18.97, -72.29),
    "HND": (15.20, -86.24),
    "HUN": (47.16, 19.50),
    "ISL": (64.96, -19.02),
    "IND": (20.59, 78.96),
    "IDN": (-0.79, 113.92),
    "IRN": (32.43, 53.69),
    "IRQ": (33.22, 43.68),
    "IRL": (53.41, -8.24),
    "ISR": (31.05, 34.85),
    "ITA": (41.87, 12.57),
    "JAM": (18.11, -77.30),
    "JPN": (36.20, 138.25),
    "JOR": (30.59, 36.24),
    "KAZ": (48.02, 66.92),
    "KEN": (-0.02, 37.91),
    "KOR": (35.91, 127.77),
    "KWT": (29.31, 47.49),
    "KGZ": (41.20, 74.77),
    "LAO": (19.86, 102.50),
    "LVA": (56.88, 24.60),
    "LBN": (33.85, 35.86),
    "LSO": (-29.61, 28.23),
    "LBR": (6.43, -9.43),
    "LBY": (26.34, 17.23),
    "LTU": (55.17, 23.88),
    "LUX": (49.82, 6.13),
    "MDG": (-18.77, 46.87),
    "MWI": (-13.25, 34.30),
    "MYS": (4.21, 108.00),
    "MDV": (3.20, 73.22),
    "MLI": (17.57, -4.00),
    "MLT": (35.94, 14.38),
    "MRT": (21.01, -10.94),
    "MEX": (23.63, -102.55),
    "MDA": (47.41, 28.37),
    "MNG": (46.86, 103.85),
    "MNE": (42.71, 19.37),
    "MAR": (31.79, -7.09),
    "MOZ": (-18.67, 35.53),
    "MMR": (16.87, 96.19),
    "NAM": (-22.96, 18.49),
    "NPL": (28.39, 84.12),
    "NLD": (52.13, 5.29),
    "NZL": (-40.90, 174.89),
    "NIC": (12.87, -85.21),
    "NER": (17.61, 8.08),
    "NGA": (9.08, 8.68),
    "MKD": (41.61, 21.75),
    "NOR": (60.47, 8.47),
    "OMN": (21.51, 55.92),
    "PAK": (30.38, 69.35),
    "PAN": (8.54, -80.78),
    "PNG": (-6.31, 143.96),
    "PRY": (-23.44, -58.44),
    "PER": (-9.19, -75.02),
    "PHL": (12.88, 121.77),
    "POL": (51.92, 19.15),
    "PRT": (39.40, -8.22),
    "QAT": (25.35, 51.18),
    "ROU": (45.94, 24.97),
    "RUS": (61.52, 105.32),
    "RWA": (-1.94, 29.87),
    "SAU": (23.89, 45.08),
    "SEN": (14.50, -14.45),
    "SRB": (44.02, 20.91),
    "SLE": (8.46, -11.78),
    "SGP": (1.35, 103.82),
    "SVK": (48.67, 19.70),
    "SVN": (46.15, 14.99),
    "SOM": (5.15, 46.20),
    "ZAF": (-30.56, 22.94),
    "SSD": (7.86, 29.69),
    "ESP": (40.46, -3.75),
    "LKA": (7.87, 80.77),
    "SDN": (12.86, 30.22),
    "SUR": (3.92, -56.03),
    "SWE": (60.13, 18.64),
    "CHE": (46.82, 8.23),
    "SYR": (34.80, 38.99),
    "TJK": (38.86, 71.28),
    "TZA": (-6.37, 34.89),
    "THA": (15.87, 100.99),
    "TLS": (-8.87, 125.73),
    "TGO": (8.62, 0.82),
    "TTO": (10.69, -61.22),
    "TUN": (33.89, 9.54),
    "TUR": (38.96, 35.24),
    "TKM": (38.97, 59.56),
    "UGA": (1.37, 32.29),
    "UKR": (48.38, 31.17),
    "ARE": (23.42, 53.85),
    "GBR": (55.38, -3.44),
    "USA": (37.09, -95.71),
    "URY": (-32.52, -55.77),
    "UZB": (41.38, 64.59),
    "VEN": (6.42, -66.59),
    "VNM": (14.06, 108.28),
    "PSE": (31.95, 35.23),
    "YEM": (15.55, 48.52),
    "ZMB": (-13.13, 27.85),
    "ZWE": (-19.02, 29.15),
    "TWN": (23.70, 121.00),
    "HKG": (22.35, 114.18),
    "PRK": (40.34, 127.51),
    "GNQ": (1.65, 10.27),
    "CPV": (16.54, -23.04),
    "COM": (-11.65, 43.33),
    "MUS": (-20.35, 57.55),
    "SYC": (-4.68, 55.49),
    "BRN": (4.54, 114.73),
    "FJI": (-16.58, 179.41),
    "SLB": (-9.64, 160.16),
    "VUT": (-15.38, 166.96),
    "WSM": (-13.76, -172.10),
    "TON": (-21.18, -175.20),
    "KIR": (1.87, -157.36),
    "MHL": (7.13, 171.18),
    "FSM": (6.92, 158.18),
    "PLW": (7.51, 134.58),
    "NRU": (-0.53, 166.93),
    "TUV": (-7.11, 177.65),
    "BHS": (25.03, -77.40),
    "BLZ": (17.19, -88.49),
    "STP": (0.19, 6.61),
}


def _log_weight(value: float, log_min: float, log_max: float) -> float:
    if value <= 0:
        return 0.0
    log_val = math.log10(value)
    if log_max <= log_min:
        return 0.5
    return max(0.0, min(1.0, (log_val - log_min) / (log_max - log_min)))


class WorldBankClient:
    def __init__(self, settings: Settings) -> None:
        self.cache = ResponseCache(
            settings.echolens_cache_db, settings.echolens_cache_ttl_seconds
        )

    async def population(self) -> FeatureCollection:
        """
        Fetch the most-recent population figure for every country.

        Uses ``mrv=1`` (most-recent value) so countries whose latest World
        Bank upload is 2022 or 2023 are still included instead of being
        dropped by a hard year filter.  Pagination is handled automatically
        so all economies are returned regardless of the total count.
        """
        all_records: list[Any] = []
        all_cached = True
        any_stale = False

        page = 1
        total_pages = 1  # updated after the first response

        while page <= total_pages:
            payload, cached, stale = await self._fetch_page(page)
            all_cached = all_cached and cached
            any_stale = any_stale or stale

            if isinstance(payload, list) and len(payload) > 1:
                meta = payload[0] or {}
                total_pages = int(meta.get("pages", 1))
                all_records.extend(payload[1] or [])
            page += 1

        # Only keep records that have a value AND a known centroid
        valid = [
            r
            for r in all_records
            if r.get("value") is not None
            and r.get("countryiso3code") in COUNTRY_CENTROIDS
        ]

        # Compute log-scale weight bounds
        values = [r["value"] for r in valid if r["value"] > 0]
        log_min = math.log10(min(values)) if values else 4.0
        log_max = math.log10(max(values)) if values else 9.0

        return FeatureCollection(
            meta=ApiMeta(source="World Bank", cached=all_cached, stale=any_stale),
            features=[
                EarthFeature(
                    id=f"population:{r['countryiso3code']}",
                    layer="population",
                    title=r["country"]["value"],
                    coordinates=Coordinates(
                        lat=COUNTRY_CENTROIDS[r["countryiso3code"]][0],
                        lon=COUNTRY_CENTROIDS[r["countryiso3code"]][1],
                    ),
                    value=r.get("value"),
                    unit="people",
                    observed_at=r.get("date"),
                    properties={
                        "countryiso3code": r.get("countryiso3code"),
                        "indicator": r.get("indicator", {}).get("value"),
                        "weight": _log_weight(r["value"], log_min, log_max),
                    },
                )
                for r in valid
            ],
        )

    async def _fetch_page(self, page: int) -> tuple[Any, bool, bool]:
        params = {
            "format": "json",
            "mrv": 1,
            "per_page": _PER_PAGE,
            "page": page,
        }

        async def fetch() -> Any:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.get(WORLD_BANK_POPULATION_URL, params=params)
                response.raise_for_status()
                return response.json()

        return await cached_get_json(
            self.cache,
            f"population:mrv_v2:p{page}",
            fetch,
        )
