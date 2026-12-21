import Link from "next/link";
import Logo from "./Logo";

const REPO = process.env.NEXT_PUBLIC_REPO_URL || "https://github.com/LiGWen/bomlift";

export default function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <Logo />
            <p style={{ margin: "14px 0 0", fontSize: 14, color: "#a9bcc3", maxWidth: 320, lineHeight: 1.55 }}>
              Turn supplier spec-sheet PDFs into clean, checked BOM tables. Built for hardware buyers, EMS quoting
              teams and anyone tired of re-typing part numbers.
            </p>
          </div>
          <div>
            <h4>Product</h4>
            <ul>
              <li>
                <Link href="/app">Extractor</Link>
              </li>
              <li>
                <Link href="/pricing">Pricing</Link>
              </li>
              <li>
                <Link href="/app?sample=nx-240-connector-bom.pdf">Live sample</Link>
              </li>
              <li>
                <a href={REPO} rel="noreferrer" target="_blank">
                  Source on GitHub
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4>Use cases</h4>
            <ul>
              <li>
                <Link href="/use-cases/bom-pdf-to-excel">BOM PDF to Excel</Link>
              </li>
              <li>
                <Link href="/use-cases/connector-datasheet-extraction">Connector datasheets</Link>
              </li>
              <li>
                <Link href="/use-cases/supplier-quote-pdf-to-csv">Supplier quote PDFs</Link>
              </li>
              <li>
                <Link href="/use-cases/packing-list-to-csv">Packing lists</Link>
              </li>
            </ul>
          </div>
          <div>
            <h4>Resources</h4>
            <ul>
              <li>
                <a href={`${REPO}/blob/main/docs/USAGE.md`} rel="noreferrer" target="_blank">
                  Usage guide
                </a>
              </li>
              <li>
                <a href={`${REPO}/blob/main/docs/INSTALL.md`} rel="noreferrer" target="_blank">
                  Self-hosting
                </a>
              </li>
              <li>
                <a href={`${REPO}/blob/main/docs/ANDROID.md`} rel="noreferrer" target="_blank">
                  Android / PWA
                </a>
              </li>
              <li>
                <Link href="/privacy">Privacy</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} BOMLift. Extraction runs per request; your PDFs are never stored.</span>
          <span>MADE FOR PEOPLE WHO READ SPEC SHEETS</span>
        </div>
      </div>
    </footer>
  );
}
