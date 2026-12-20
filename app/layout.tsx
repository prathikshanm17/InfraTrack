import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F6F2" },
    { media: "(prefers-color-scheme: dark)", color: "#13161B" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "InfraTrack | Public Infrastructure Asset Monitoring System",
    template: "%s | InfraTrack",
  },
  description:
    "Public infrastructure issue reporting and repair tracking for Yelahanka, Doddaballapura, Devanahalli, Anekal, Hoskote, and Nelamangala taluks.",
  icons: {
    icon: "/logo.svg",
    apple: "/logo.svg",
  },
  openGraph: {
    title: "InfraTrack | Public Infrastructure Asset Monitoring System",
    description:
      "Report damaged roads, streetlights, pipelines, and public buildings in your taluk and follow the repair until it is closed.",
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
