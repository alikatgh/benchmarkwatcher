import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import { THEME_BOOT_SCRIPT } from "@benchmarkwatcher/ui";
import { Providers } from "@/components/shell/providers";
import { AppShell } from "@/components/shell/app-shell";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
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
      className={`${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
