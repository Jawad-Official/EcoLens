"use client";

import { X } from "lucide-react";
import type { ApiMeta, EarthFeature } from "@/types/earth";

export function FeaturePanel({
  selectedFeature,
  notices,
  onClose,
}: {
  selectedFeature: EarthFeature | null;
  notices: ApiMeta[];
  onClose: () => void;
}) {
  return (
    <aside className="inspector" aria-label="Signal details">
      <div className="inspector-header">
        <div>
          <p className="eyebrow">Signal detail</p>
          <h2>{selectedFeature?.title ?? "Select a signal"}</h2>
        </div>
        {selectedFeature ? (
          <button type="button" onClick={onClose} aria-label="Close detail panel">
            <X size={17} />
          </button>
        ) : null}
      </div>

      {selectedFeature ? (
        <div className="detail-grid">
          <Detail label="Layer" value={selectedFeature.layer.replace("_", " ")} />
          <Detail label="Status" value={selectedFeature.status ?? "unknown"} />
          <Detail label="Severity" value={selectedFeature.severity ?? "not reported"} />
          <Detail
            label="Value"
            value={
              selectedFeature.value === null
                ? "not reported"
                : `${selectedFeature.value}${selectedFeature.unit ? ` ${selectedFeature.unit}` : ""}`
            }
          />
          <Detail label="Observed" value={selectedFeature.observed_at ?? "latest available"} />
          <Detail
            label="Coordinates"
            value={
              selectedFeature.coordinates
                ? `${selectedFeature.coordinates.lat.toFixed(3)}, ${selectedFeature.coordinates.lon.toFixed(3)}`
                : "regional aggregate"
            }
          />
        </div>
      ) : (
        <p className="empty-copy">
          Click a globe or map marker to inspect the live data behind it. Country population entries are regional signals
          and may not have point coordinates.
        </p>
      )}

      <div className="notice-stack">
        <h3>Feed notices</h3>
        {notices.length ? (
          notices.map((notice) => (
            <div className="notice" key={`${notice.source}-${notice.message ?? notice.stale}`}>
              <strong>{notice.source}</strong>
              <span>{notice.message ?? (notice.stale ? "Showing stale cached data." : "Feed needs attention.")}</span>
            </div>
          ))
        ) : (
          <p>No active feed notices.</p>
        )}
      </div>
    </aside>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

