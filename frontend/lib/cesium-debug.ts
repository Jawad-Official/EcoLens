/**
 * Cesium/Resium Debug Utilities
 * Provides detailed logging and error tracking for 3D globe initialization
 */

export function setupCesiumDebug() {
  if (typeof window === "undefined") {
    return;
  }

  console.log("=== CESIUM DEBUG SETUP ===");

  // Log environment variables
  console.log("NEXT_PUBLIC_CESIUM_ION_TOKEN:", process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN ? "SET" : "NOT SET");
  console.log("Node environment:", process.env.NODE_ENV);

  // Monitor all console errors related to Cesium
  const originalError = console.error;
  console.error = function (...args: any[]) {
    const errorStr = args.map((arg) => {
      if (typeof arg === "object") {
        return JSON.stringify(arg, null, 2);
      }
      return String(arg);
    }).join(" ");

    if (errorStr.includes("cesium") || errorStr.includes("resium") || errorStr.includes("Viewer")) {
      console.log(
        "%c[CESIUM ERROR INTERCEPTED]",
        "color: #ff6b6b; font-weight: bold",
        args
      );
    }

    originalError.apply(console, args as any);
  };

  // Setup global handlers
  window.addEventListener("error", (event) => {
    console.log("%c[GLOBAL ERROR EVENT]", "color: #ffa726; font-weight: bold", {
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      error: event.error?.stack,
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    console.log(
      "%c[UNHANDLED REJECTION EVENT]",
      "color: #ff6b6b; font-weight: bold",
      {
        reason: event.reason,
        promise: event.promise,
      }
    );
  });

  // Log when Cesium is loaded
  const checkCesium = setInterval(() => {
    if ((window as any).Cesium) {
      console.log("%c[CESIUM LOADED]", "color: #4caf50; font-weight: bold", {
        version: (window as any).Cesium?.VERSION,
        hasIon: !!(window as any).Cesium?.Ion,
      });
      clearInterval(checkCesium);
    }
  }, 100);

  // Timeout after 5 seconds
  setTimeout(() => {
    clearInterval(checkCesium);
  }, 5000);

  // Log WebGL context
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");

    if (gl) {
      console.log("%c[WEBGL CONTEXT]", "color: #4caf50; font-weight: bold", {
        vendor: gl.getParameter(gl.VENDOR),
        renderer: gl.getParameter(gl.RENDERER),
        version: gl.getParameter(gl.VERSION),
        isWebGL2: gl instanceof WebGL2RenderingContext,
      });
    } else {
      console.error("%c[WEBGL NOT AVAILABLE]", "color: #ff6b6b; font-weight: bold");
    }
  } catch (err) {
    console.error("Failed to check WebGL context:", err);
  }
}

export function logCesiumInitialization() {
  console.log(
    "%c[CESIUM INITIALIZATION LOG]",
    "color: #1976d2; font-weight: bold"
  );

  // Check if Cesium is available
  if ((window as any).Cesium) {
    console.log("Cesium available:", true);
    console.log("Cesium.Ion.defaultAccessToken:", (window as any).Cesium.Ion.defaultAccessToken ? "SET" : "NOT SET");
  } else {
    console.log("Cesium available:", false);
  }

  // Check window.CESIUM_BASE_URL
  console.log("CESIUM_BASE_URL:", (window as any).CESIUM_BASE_URL);

  // Check if Resium can be imported
  try {
    console.log("Resium available: checking...");
  } catch (err) {
    console.error("Resium import error:", err);
  }
}

export function createDetailedErrorMessage(error: any): string {
  let message = "";

  if (error instanceof Error) {
    message = error.message;
    if (error.stack) {
      message += `\n\nStack:\n${error.stack}`;
    }
  } else if (typeof error === "string") {
    message = error;
  } else if (typeof error === "object" && error !== null) {
    message = JSON.stringify(error, null, 2);
  } else {
    message = String(error);
  }

  return message;
}
