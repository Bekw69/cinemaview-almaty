import type { NextConfig } from "next";
const config: NextConfig = {
  output: "standalone",
  devIndicators: false,
  poweredByHeader: false,
  compress: false,
  turbopack: { root: process.cwd() },
};
export default config;
