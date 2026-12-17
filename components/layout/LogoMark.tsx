/** Original NoRedirectQR mark: three QR "eyes" and a straight arrow (direct, no detour). */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="nrq-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--accent-2)" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="8" fill="url(#nrq-g)" />
      <g fill="none" stroke="#fff" strokeWidth="2">
        <rect x="6" y="6" width="7" height="7" rx="1.8" />
        <rect x="19" y="6" width="7" height="7" rx="1.8" />
        <rect x="6" y="19" width="7" height="7" rx="1.8" />
      </g>
      <path d="M17.5 22.5h7m0 0-2.8-2.8m2.8 2.8-2.8 2.8" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
