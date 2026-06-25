"use client";

import { useEffect } from "react";

export function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log error for debugging
    console.error("Rendering error:", error);
  }, [error]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        padding: "20px",
        backgroundColor: "#f5f5f5",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <h2 style={{ color: "#d32f2f", marginBottom: "10px" }}>
        3D Map Rendering Error
      </h2>
      <p style={{ color: "#666", marginBottom: "20px", maxWidth: "500px" }}>
        Failed to initialize the 3D globe viewer. This may be due to WebGL
        compatibility issues or missing Cesium resources.
      </p>
      <details style={{ marginBottom: "20px", maxWidth: "500px" }}>
        <summary style={{ cursor: "pointer", color: "#1976d2" }}>
          Technical Details
        </summary>
        <pre
          style={{
            backgroundColor: "#fff",
            padding: "10px",
            borderRadius: "4px",
            overflow: "auto",
            fontSize: "12px",
            marginTop: "10px",
          }}
        >
          {error.message}
        </pre>
      </details>
      <button
        onClick={reset}
        style={{
          padding: "10px 20px",
          backgroundColor: "#1976d2",
          color: "white",
          border: "none",
          borderRadius: "4px",
          cursor: "pointer",
          fontSize: "14px",
        }}
      >
        Try Again
      </button>
    </div>
  );
}
