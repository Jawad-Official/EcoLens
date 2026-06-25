"use client";

import { AlertTriangle } from "lucide-react";

export function EarthGlobeError({ error }: { error: Error }) {
  // Extract useful error information
  const errorDetails = {
    message: error.message || "Unknown error",
    stack: error.stack || "",
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        padding: "20px",
        backgroundColor: "#1a1a1a",
        color: "#fff",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <AlertTriangle
        size={48}
        color="#ff6b6b"
        style={{ marginBottom: "16px" }}
      />
      <h3 style={{ marginBottom: "8px", fontSize: "18px", fontWeight: "600" }}>
        3D Globe Failed to Load
      </h3>
      <p
        style={{
          marginBottom: "16px",
          color: "#aaa",
          maxWidth: "400px",
          textAlign: "center",
        }}
      >
        The 3D visualization encountered an issue. Try switching to 2D map mode
        or check the browser console for more details.
      </p>

      <details
        style={{
          fontSize: "12px",
          color: "#888",
          maxWidth: "500px",
          width: "100%",
        }}
      >
        <summary
          style={{ cursor: "pointer", marginBottom: "8px", color: "#ffa726" }}
        >
          ▼ Error Details
        </summary>
        <div
          style={{
            backgroundColor: "#0a0a0a",
            padding: "12px",
            borderRadius: "4px",
            marginTop: "8px",
            border: "1px solid #333",
            fontSize: "11px",
          }}
        >
          <div style={{ marginBottom: "8px" }}>
            <strong style={{ color: "#ff6b6b" }}>Message:</strong>
            <pre
              style={{
                margin: "4px 0 0 0",
                padding: "4px 6px",
                backgroundColor: "#1a1a1a",
                borderRadius: "2px",
                overflow: "auto",
                maxHeight: "100px",
              }}
            >
              {errorDetails.message}
            </pre>
          </div>

          {errorDetails.stack && (
            <div>
              <strong style={{ color: "#ff6b6b" }}>Stack Trace:</strong>
              <pre
                style={{
                  margin: "4px 0 0 0",
                  padding: "4px 6px",
                  backgroundColor: "#1a1a1a",
                  borderRadius: "2px",
                  overflow: "auto",
                  maxHeight: "150px",
                  fontSize: "10px",
                  lineHeight: "1.3",
                }}
              >
                {errorDetails.stack}
              </pre>
            </div>
          )}
        </div>
      </details>

      <p
        style={{
          marginTop: "16px",
          fontSize: "12px",
          color: "#666",
          textAlign: "center",
        }}
      >
        Open Developer Tools (F12) and check the Console tab for full error
        information.
      </p>
    </div>
  );
}
