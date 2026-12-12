"use client";

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "16px",
          backgroundColor: "#F7F6F2",
          color: "#1B1F24",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: "14px",
        }}
      >
        <div
          style={{
            maxWidth: "460px",
            width: "100%",
            backgroundColor: "#FFFFFF",
            border: "1px solid #E3E0D8",
            borderRadius: "4px",
            padding: "24px",
          }}
        >
          <h1 style={{ margin: "0 0 8px", fontSize: "18px", fontWeight: 600 }}>
            Application error
          </h1>
          <p style={{ margin: "0 0 16px", color: "#5B6470", lineHeight: 1.5 }}>
            InfraTrack encountered an unexpected error. Try reloading the page.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              height: "36px",
              padding: "0 14px",
              backgroundColor: "#0F5C5C",
              color: "#FFFFFF",
              border: "none",
              borderRadius: "4px",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
