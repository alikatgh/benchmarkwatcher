import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@benchmarkwatcher/ui", "@benchmarkwatcher/api-client"],
};

export default nextConfig;
