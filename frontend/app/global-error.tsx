"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("=== GLOBAL ERROR BOUNDARY (ROOT LAYOUT) ===");
    console.error("This is a critical error from the root layout");
    console.error("Error name:", error.name);
    console.error("Error message:", error.message);
    console.error("Error stack:", error.stack);
    console.error("Full error:", error);
  }, [error]);

  return (
    <html>
      <body
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          padding: "20px",
          backgroundColor: "#1a1a1a",
          fontFamily: "system-ui, -apple-system, sans-serif",
          color: "#fff",
          margin: "0",
        }}
      >
        <h1 style={{ color: "#ff6b6b", marginBottom: "10px", fontSize: "28px" }}>
          Critical Error
        </h1>
        <p
          style={{
            color: "#aaa",
            marginBottom: "20px",
            maxWidth: "500px",
            textAlign: "center",
          }}
        >
          A critical error occurred that prevented the application from loading.
        </p>

        <details
          style={{
            marginBottom: "20px",
            maxWidth: "600px",
            width: "100%",
            fontSize: "12px",
          }}
        >
          <summary
            style={{
              cursor: "pointer",
              color: "#ffa726",
              marginBottom: "10px",
              fontWeight: "500",
            }}
          >
            ▼ Error Details
          </summary>
          <div
            style={{
              backgroundColor: "#0a0a0a",
              padding: "12px",
              borderRadius: "4px",
              border: "1px solid #333",
              marginTop: "10px",
            }}
          >
            <div style={{ marginBottom: "10px" }}>
              <strong style={{ color: "#ff6b6b" }}>Error:</strong>
              <pre
                style={{
                  margin: "4px 0 0 0",
                  padding: "4px 6px",
                  backgroundColor: "#1a1a1a",
                  borderRadius: "2px",
                  overflow: "auto",
                  maxHeight: "200px",
                  fontSize: "10px",
                  lineHeight: "1.4",
                }}
              >
                {error.message}
                {error.stack && `\n\n${error.stack}`}
              </pre>
            </div>
          </div>
        </details>

        <button
          onClick={reset}
          style={{
            padding: "10px 24px",
            backgroundColor: "#1976d2",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            fontSize: "14px",
            fontWeight: "500",
            marginTop: "16px",
          }}
        >
          Try Again
        </button>
      </body>
    </html>
  );
}
