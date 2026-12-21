import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "BOMLift — Turn spec-sheet PDFs into clean BOM tables",
    template: "%s · BOMLift",
  },
  description:
    "BOMLift extracts bill-of-materials and parts tables from supplier PDF spec sheets and quotes. Multi-page stitching, borderless tables, qty × price checks. Export CSV, Excel or JSON in seconds.",
  keywords: [
    "BOM PDF to Excel",
    "extract BOM from PDF",
    "bill of materials PDF to CSV",
    "parts table extraction",
    "supplier quote PDF to CSV",
    "spec sheet PDF parser",
    "invoice table extraction",
  ],
  applicationName: "BOMLift",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/icon-192.png" }],
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "BOMLift",
    title: "BOMLift — Turn spec-sheet PDFs into clean BOM tables",
    description:
      "Upload a supplier PDF, get a checked BOM table you can export to CSV, Excel or JSON. Free while in beta.",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "BOMLift — spec-sheet PDF to clean BOM table" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "BOMLift — Turn spec-sheet PDFs into clean BOM tables",
    description: "Multi-page stitching, borderless tables, qty × price checks. Export CSV, Excel or JSON.",
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0d1b24",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
