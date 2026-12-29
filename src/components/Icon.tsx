import type { ReactNode } from "react";

const P: Record<string, ReactNode> = {
  home: <path d="M3.5 10.8 12 3.5l8.5 7.3V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-6v6H5A1.5 1.5 0 0 1 3.5 19z" />,
  games: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17" />
      <path d="M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.100-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5s1.2-6.1 3.8-8.5z" />
    </>
  ),
  server: (
    <>
      <rect x="3.5" y="4" width="17" height="6.5" rx="2" />
      <rect x="3.5" y="13.5" width="17" height="6.5" rx="2" />
      <path d="M7.5 7.250h.01M7.500 16.750h.01" />
    </>
  ),
  cube: (
    <>
      <path d="M12 3.200 4 7.600v8.800l8 4.400 8-4.400V7.600z" />
      <path d="M4 7.600 12 12l8-4.400M12 12v8.800" />
    </>
  ),
  puzzle: (
    <path d="M9.500 4.500a2 2 0 1 1 4 0V6h3.500a1 1 0 0 1 1 1v3.500h-1.500a2 2 0 1 0 0 4H18V18a1 1 0 0 1-1 1h-3.500v-1.500a2 2 0 1 0-4 0V19H6a1 1 0 0 1-1-1v-3.500h1.500a2 2 0 1 0 0-4H5V7a1 1 0 0 1 1-1h3.500z" />
  ),
  layers: (
    <>
      <path d="m12 3.500 8.500 4.500-8.500 4.500L3.500 8z" />
      <path d="m3.500 12.200 8.500 4.500 8.500-4.500" />
      <path d="m3.500 16.200 8.500 4.500 8.500-4.500" />
    </>
  ),
  gauge: (
    <>
      <path d="M4.200 18a8.500 8.500 0 1 1 15.600 0" />
      <path d="m12 14 4-4.500" />
      <circle cx="12" cy="14" r="1" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="2.300" />
      <circle cx="8" cy="17" r="2.300" />
    </>
  ),
  play: <path d="M8 5.200v13.600a.6.6 0 0 0 .9.5l11-6.800a.6.6 0 0 0 0-1L8.900 4.700a.6.6 0 0 0-.9.500z" fill="currentColor" />,
  download: (
    <>
      <path d="M12 4v11M7.500 11 12 15.500 16.500 11" />
      <path d="M5 19.500h14" />
    </>
  ),
  chevL: <path d="m14.500 6-6 6 6 6" />,
  chevR: <path d="m9.500 6 6 6-6 6" />,
  chevD: <path d="m6 9.500 6 6 6-6" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: (
    <>
      <path d="M4.500 7h15M9.500 7V4.500h5V7" />
      <path d="M6.500 7l.8 12a1.500 1.500 0 0 0 1.500 1.400h6.400a1.500 1.500 0 0 0 1.500-1.400L17.500 7" />
    </>
  ),
  folder: <path d="M3.500 7.500a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2v7.500a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />,
  cpu: (
    <>
      <rect x="6.500" y="6.500" width="11" height="11" rx="2" />
      <rect x="9.500" y="9.500" width="5" height="5" rx=".8" />
      <path d="M9.500 3.500v3M14.500 3.500v3M9.500 17.500v3M14.500 17.500v3M3.500 9.500h3M3.500 14.500h3M17.500 9.500h3M17.500 14.500h3" />
    </>
  ),
  ram: (
    <>
      <rect x="3" y="7.500" width="18" height="8" rx="1.500" />
      <path d="M7 11.500v0M11 11.500v0M15 11.500v0M7 15.500v3M12 15.500v3M17 15.500v3" />
    </>
  ),
  monitor: (
    <>
      <rect x="3" y="4.500" width="18" height="12" rx="2" />
      <path d="M8.500 20h7M12 16.500V20" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M12 7.500V12l3 2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M12 11v5.500M12 7.800v.01" />
    </>
  ),
  refresh: (
    <>
      <path d="M19.500 11.500A7.500 7.500 0 1 0 17.300 17" />
      <path d="M19.500 5v6.500H13" />
    </>
  ),
  restore: (
    <>
      <path d="M4 12.500a8 8 0 1 0 2.500-6" />
      <path d="M4 4.500V9h4.500" />
    </>
  ),
  external: (
    <>
      <path d="M14 4.500h5.500V10M19.500 4.500 11 13" />
      <path d="M17.500 14v4a1.500 1.500 0 0 1-1.500 1.500H6A1.500 1.500 0 0 1 4.500 18V8A1.500 1.500 0 0 1 6 6.500h4" />
    </>
  ),
  bolt: <path d="M13 3.500 5.500 13.500H11l-1 7 7.500-10H12z" />,
  wifi: (
    <>
      <path d="M3.500 9.500a12 12 0 0 1 17 0M6.500 12.800a7.800 7.800 0 0 1 11 0M9.500 16a3.500 3.500 0 0 1 5 0" />
      <path d="M12 19.200v.01" />
    </>
  ),
  edit: (
    <>
      <path d="M4.500 19.500 5 15.800 15.800 5a1.800 1.800 0 0 1 2.500 0l.7.7a1.800 1.800 0 0 1 0 2.500L8.200 19z" />
      <path d="m14 7 3 3" />
    </>
  ),
  power: (
    <>
      <path d="M12 3.500v8" />
      <path d="M7 6.500a8 8 0 1 0 10 0" />
    </>
  ),
  panel: (
    <>
      <rect x="3.500" y="4.500" width="17" height="15" rx="3" />
      <path d="M9.500 4.500v15" />
    </>
  ),
  bell: (
    <>
      <path d="M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5z" />
      <path d="M10 20.500h4" />
    </>
  ),
  stop: <rect x="6.500" y="6.500" width="11" height="11" rx="2" />,
  eye: (
    <>
      <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" />
      <circle cx="12" cy="12" r="2.800" />
    </>
  ),
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 20, className, stroke = 1.6 }: { name: IconName; size?: number; className?: string; stroke?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {P[name]}
    </svg>
  );
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="lg1" x1="8" y1="6" x2="40" y2="44">
          <stop stopColor="#ffffff" stopOpacity=".95" />
          <stop offset="1" stopColor="#9fb3bd" stopOpacity=".55" />
        </linearGradient>
        <radialGradient id="lg2" cx=".35" cy=".3" r=".8">
          <stop stopColor="#ffffff" stopOpacity=".5" />
          <stop offset="1" stopColor="#8fdcea" stopOpacity=".06" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="19.500" stroke="url(#lg1)" strokeWidth="1.600" />
      <circle cx="24" cy="24" r="11.500" fill="url(#lg2)" stroke="url(#lg1)" strokeWidth="1.200" />
      <path d="M14.500 17.500A11.500 11.500 0 0 1 22 12.800" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" opacity=".9" />
      <circle cx="24" cy="24" r="2.200" fill="#fff" opacity=".9" />
    </svg>
  );
}
