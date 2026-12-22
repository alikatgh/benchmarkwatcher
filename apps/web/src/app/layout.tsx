import type { Metadata } from "next";
import { Geist, JetBrains_Mono, Source_Serif_4 } from "next/font/google";
import { THEME_BOOT_SCRIPT } from "@benchmarkwatcher/ui";
import { Providers } from "@/components/shell/providers";
import { AppShell } from "@/components/shell/app-shell";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const sourceSerif4 = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-source-serif-4",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://benchmarkwatcher.online"),
  title: {
    default: "Public data, benchmarks & company research | BenchmarkWatcher",
    template: "%s | BenchmarkWatcher",
  },
  description:
    "Explore historical commodity benchmarks, World Bank and FAOSTAT country histories, SEC company disclosures, interactive charts, CSV exports, and source-backed research tools.",
  openGraph: {
    type: "website",
    siteName: "BenchmarkWatcher",
    title: "Public data, benchmarks & company research | BenchmarkWatcher",
    description:
      "Historical commodity benchmarks, international reference series, and SEC company disclosures.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geist.variable} ${sourceSerif4.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-[var(--bw-accent)] focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-[var(--bw-accent-ink)] focus:shadow-lg"
        >
          Skip to main content
        </a>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
