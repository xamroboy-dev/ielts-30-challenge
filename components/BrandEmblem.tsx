'use client';

export default function BrandEmblem({ size = 38 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="irGradBg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#151716" />
          <stop offset="55%" stopColor="#565c5a" />
          <stop offset="100%" stopColor="#151716" />
        </linearGradient>
        <linearGradient id="irGradAccent" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9a9c95" />
          <stop offset="100%" stopColor="#e9e4d8" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#irGradBg)" />
      <rect
        x="2.75"
        y="2.75"
        width="42.5"
        height="42.5"
        rx="12.25"
        stroke="url(#irGradAccent)"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />

      {/* Yuqori akademik yo'nalish chizig'i */}
      <path
        d="M13 15.5C17.5 12.5 21.5 12.5 24 15.2C26.5 12.5 30.5 12.5 35 15.5"
        stroke="#e9e4d8"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Markaziy IR monogrammasi */}
      <text
        x="24"
        y="31.5"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="15.5"
        fontWeight="800"
        letterSpacing="0.8"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        IR
      </text>

      {/* Pastki ritm chizig'i */}
      <line
        x1="15"
        y1="36.5"
        x2="33"
        y2="36.5"
        stroke="#9a9c95"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
    </svg>
  );
}
