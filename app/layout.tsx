import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0F5C5C" },
    { media: "(prefers-color-scheme: dark)", color: "#13161B" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "InfraTrack | Public Infrastructure Asset Monitoring System",
    template: "%s | InfraTrack",
  },
  description:
    "Municipal infrastructure operations console and citizen issue tracker for reporting and resolving public asset defects.",
  icons: {
    icon: "/logo.svg",
    apple: "/logo.svg",
  },
  openGraph: {
    title: "InfraTrack | Public Infrastructure Asset Monitoring System",
    description:
      "Report damaged roads, streetlights, pipelines, and public buildings and track municipal repairs.",
    type: "website",
    siteName: "InfraTrack",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-dvh font-sans text-sm antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              className:
                "rounded-[4px] border border-border bg-card text-foreground shadow-popover text-sm",
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
