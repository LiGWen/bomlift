import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["pdfjs-dist", "exceljs", "stripe"],
  poweredByHeader: false,
};

export default nextConfig;
