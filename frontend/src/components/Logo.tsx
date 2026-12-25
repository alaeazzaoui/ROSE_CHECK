import { useId } from "react";

// Logo RoseCheck : le ruban rose dont les boucles forment un cœur (même dessin que public/favicon.svg).
export default function Logo({ size = 24, className = "" }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F9A8D4" />
          <stop offset="1" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBCFE8" />
          <stop offset="1" stopColor="#F472B6" />
        </linearGradient>
        <mask id={`${id}m`}>
          <rect width="100" height="100" fill="#fff" />
          <path d="M27,96 L33,86 L39,96 Z M61,96 L67,86 L73,96 Z" fill="#000" />
        </mask>
      </defs>
      <g mask={`url(#${id}m)`}>
        <path d="M33,95 L50,66 C64,48 86,40 84,23 C82,9 60,6 50,24" fill="none" stroke={`url(#${id}b)`} strokeWidth="12" strokeLinejoin="round" />
        <path d="M67,95 L50,66 C36,48 14,40 16,23 C18,9 40,6 50,24" fill="none" stroke={`url(#${id}a)`} strokeWidth="12" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
