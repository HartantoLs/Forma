import Link from "next/link";

export default function Logo({ href = "/", size = 32 }: { href?: string; size?: number }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 font-extrabold tracking-tight text-ink">
      <span
        className="squircle-icon flex items-center justify-center rounded-[10px] text-white"
        style={{ width: size, height: size, background: "var(--accent-grad)", ["--glow" as string]: "rgba(79,70,229,.5)" }}
      >
        <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 4h12M6 4v16M6 12h8" />
        </svg>
      </span>
      <span className="text-[17px]">Forma</span>
    </Link>
  );
}
