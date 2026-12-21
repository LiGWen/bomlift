import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Workspace from "@/components/Workspace";

export const metadata: Metadata = {
  title: "Extractor — PDF to BOM table",
  description:
    "Upload a supplier spec sheet or quote, review the checked BOM table, edit cells inline and export CSV, Excel or JSON.",
  alternates: { canonical: "/app" },
};

export default function AppPage() {
  return (
    <>
      <SiteNav />
      <main>
        <Workspace />
      </main>
      <SiteFooter />
    </>
  );
}
