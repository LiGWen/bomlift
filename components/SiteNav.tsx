import Link from "next/link";
import Logo from "./Logo";
import { ArrowRightIcon } from "./Icons";

export default function SiteNav() {
  return (
    <header className="nav">
      <div className="wrap nav-inner">
        <Logo />
        <nav className="nav-links" aria-label="Main">
          <Link href="/#how" className="hide-sm">
            How it works
          </Link>
          <Link href="/#checks" className="hide-sm">
            Checks
          </Link>
          <Link href="/#use-cases" className="hide-sm">
            Use cases
          </Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/app" className="btn btn-accent btn-sm">
            Open the extractor
            <ArrowRightIcon />
          </Link>
        </nav>
      </div>
    </header>
  );
}
