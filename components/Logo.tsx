import Link from "next/link";

export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="3" fill="#0d1b24" />
      <rect x="6" y="8" width="12" height="3.5" fill="#c9f24d" />
      <rect x="6" y="13.5" width="9" height="3.5" fill="#c9f24d" opacity="0.72" />
      <rect x="6" y="19" width="7" height="3.5" fill="#c9f24d" opacity="0.45" />
      <path d="M23 23.5V9.5M19.5 13L23 9.5l3.5 3.5" stroke="#c9f24d" strokeWidth="2" fill="none" />
    </svg>
  );
}

export default function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="logo" aria-label="BOMLift home">
      <LogoMark />
      <span>
        BOM<span style={{ fontWeight: 500 }}>Lift</span>
      </span>
    </Link>
  );
}
