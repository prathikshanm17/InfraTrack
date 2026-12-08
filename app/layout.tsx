import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "InfraTrack – Public Infrastructure Asset Monitoring System",
  description:
    "Report and monitor public infrastructure conditions across roads, streetlights, drinking water, drainage, garbage collection, and public parks.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-brand-surface text-brand-ink antialiased">
        {children}
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
