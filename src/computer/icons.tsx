// Original icons, drawn from simple shapes.

import type { ReactNode } from "react";
import type { ToolId } from "../shared/computer.ts";

const shapes: Readonly<Record<ToolId, ReactNode>> = {
  "mail": (
    <>
      <rect x="2" y="6" width="28" height="20" rx="2" fill="#e8dcc0" />
      <path d="M2 8 16 19 30 8" fill="none" stroke="#a4793a" strokeWidth="2.4" />
    </>
  ),
  "tickets": (
    <>
      <path d="M3 9h26v5a3 3 0 0 0 0 6v5H3v-5a3 3 0 0 0 0-6z" fill="#d9a441" />
      <path d="M20 10v15" stroke="#7d5a17" strokeWidth="1.8" strokeDasharray="2.4 2.2" />
      <path d="M7 14h9M7 19h6" stroke="#7d5a17" strokeWidth="2" />
    </>
  ),
  "chat": (
    <>
      <path d="M3 5h20v14H12l-5 5v-5H3z" fill="#6f9c8b" />
      <path d="M13 12h16v12h-3v5l-5-5h-8z" fill="#cfe3da" stroke="#4f7b6b" strokeWidth="1" />
      <path d="M17 18h8" stroke="#4f7b6b" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  "browser": (
    <>
      <circle cx="16" cy="16" r="13" fill="#5f86a8" />
      <path d="M16 3 20.5 16 16 29 11.5 16z" fill="#f1ead8" />
      <path d="M16 3 20.5 16h-9z" fill="#c75b3b" />
      <circle cx="16" cy="16" r="1.8" fill="#31485c" />
    </>
  ),
  "studio": (
    <>
      <path d="M11 6a5 5 0 0 1 10 0" fill="none" stroke="#4b3f72" strokeWidth="2.2" />
      <path d="M8 9h16l-2 17H10z" fill="#5d4f8c" />
      <path d="M12 12h8l-1.2 11h-5.6z" fill="#ffd97a" />
      <path d="M16 14c2.6 3 2.6 6.500 0 7.500-2.600-1-2.600-4.500 0-7.500z" fill="#e07b2e" />
      <rect x="8" y="26" width="16" height="3" rx="1" fill="#4b3f72" />
    </>
  ),
  "rowkeeper": (
    <>
      <rect x="3" y="5" width="26" height="22" rx="2" fill="#f1ead8" stroke="#3f6f73" strokeWidth="2" />
      <path d="M3 12h26" stroke="#3f6f73" strokeWidth="2" />
      <path d="M4 17.500h24M4 22.500h24M12 12v15M21 12v15" stroke="#9fbcb9" strokeWidth="1.400" />
      <rect x="12.700" y="18.200" width="7.600" height="3.600" fill="#d9a441" />
    </>
  ),
  "terminal": (
    <>
      <rect x="2" y="5" width="28" height="22" rx="2" fill="#2b2620" />
      <path d="M7 11l5 5-5 5M15 21h9" fill="none" stroke="#e0b65c" strokeWidth="2.4" />
    </>
  ),
  "notepad": (
    <>
      <rect x="3" y="4" width="26" height="24" rx="2" fill="#3f6b52" />
      <path d="M6 7h20v18H6z" fill="#fffdf4" />
      <path d="M9 12h12M9 16h9" stroke="#8b9284" strokeWidth="1.600" />
      <circle cx="20" cy="20.500" r="2.800" fill="#4a5f8c" />
      <circle cx="16" cy="22.500" r="1.100" fill="#4a5f8c" />
      <path d="M27 6l3 3-9 9-4 1 1-4z" fill="#d9a441" />
    </>
  ),
  "files": (
    <>
      <path d="M3 7h10l3 4h13v16H3z" fill="#c08f3e" />
      <path d="M7 9h18v12H7z" fill="#fffdf4" />
      <path d="M10 12h11M10 15h8" stroke="#8b9284" strokeWidth="1.600" />
      <path d="M1 15h30l-3 13H4z" fill="#e3b45c" />
      <path d="M12 21h8" stroke="#9a6d22" strokeWidth="2.200" strokeLinecap="round" />
    </>
  ),
  "music": (
    <>
      <path d="M7 19v-3a9 9 0 0 1 18 0v3" fill="none" stroke="#2c4543" strokeWidth="2.600" />
      <rect x="4" y="17" width="6" height="10" rx="2.400" fill="#d9a441" />
      <rect x="22" y="17" width="6" height="10" rx="2.400" fill="#d9a441" />
      <path d="M14 25v-7l6-1.200v7" fill="none" stroke="#b5492f" strokeWidth="1.600" />
      <circle cx="12.700" cy="25" r="1.900" fill="#b5492f" />
      <circle cx="18.700" cy="23.800" r="1.900" fill="#b5492f" />
    </>
  ),
  "build-mule": (
    <>
      <path d="M9 13 7 3l6 6zM23 13l2-10-6 6z" fill="#8a6f56" />
      <path d="M8 11q8-5 16 0l-2 12q-6 8-12 0z" fill="#a58a6f" />
      <path d="M11 21q5-3 10 0l-1 5q-4 4-8 0z" fill="#d8c5ad" />
      <circle cx="12.500" cy="15" r="1.500" fill="#33271c" />
      <circle cx="19.500" cy="15" r="1.500" fill="#33271c" />
      <path d="M14 24.500h.1M18 24.500h.1" stroke="#6b5442" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
};

export function ToolIcon({ tool, size }: { readonly tool: ToolId; readonly size: number }) {
  return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">{shapes[tool]}</svg>;
}

export type FileKind = "folder" | "code" | "note" | "program";

const fileShapes: Readonly<Record<FileKind, ReactNode>> = {
  folder: <path d="M2 8h11l3 4h14v15H2z" fill="#dba94f" />,
  code: (
    <>
      <path d="M6 3h14l6 6v20H6z" fill="#f6f1e2" stroke="#8c8674" strokeWidth="1.400" />
      <path d="M13 13l-4 4 4 4M19 13l4 4-4 4" fill="none" stroke="#5d4f8c" strokeWidth="2.200" />
    </>
  ),
  note: (
    <>
      <path d="M6 3h14l6 6v20H6z" fill="#fffdf4" stroke="#8c8674" strokeWidth="1.400" />
      <path d="M10 13h12M10 17h12M10 21h8" stroke="#3f6b52" strokeWidth="1.600" />
    </>
  ),
  program: (
    <>
      <path d="M5 5h22v22H5z" fill="#c9ced0" stroke="#6d7577" strokeWidth="1.400" />
      <path d="M10 10h12v12H10z" fill="#6d7577" />
    </>
  ),
};

export function FileIcon({ kind, size }: { readonly kind: FileKind; readonly size: number }) {
  return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">{fileShapes[kind]}</svg>;
}

/** Fenestra, the system on the bank's computers, is Latin for "window": an arched one, with a field behind it. */
export function FenestraIcon({ size }: { readonly size: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <path d="M6 27V13a10 10 0 0 1 20 0v14z" fill="#a9cbd2" />
      <path d="M6 21q10-6 20-1v7H6z" fill="#d9a441" />
      <circle cx="20.500" cy="13" r="2.600" fill="#fbeec4" />
      <path d="M6 27V13a10 10 0 0 1 20 0v14z" fill="none" stroke="#f1ead8" strokeWidth="2.400" />
      <path d="M13 3.800V27" stroke="#f1ead8" strokeWidth="1.800" />
      <path d="M3 28h26" stroke="#f1ead8" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** A wheat field after the harvest, for the desktop. */
export function Wallpaper() {
  return (
    <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="womm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6d93a4" />
          <stop offset="0.55" stopColor="#b9cdc7" />
          <stop offset="0.8" stopColor="#f0dfb4" />
        </linearGradient>
        <linearGradient id="womm-field" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cfa34d" />
          <stop offset="1" stopColor="#8f6c2c" />
        </linearGradient>
      </defs>
      <rect width="1200" height="700" fill="url(#womm-sky)" />
      <circle cx="905" cy="418" r="46" fill="#fbeec4" />
      <path d="M0 470 Q210 420 430 462 T860 446 T1200 470 V700 H0z" fill="#8fa38a" />
      <path d="M0 505 Q300 462 620 500 T1200 488 V700 H0z" fill="#6f8467" />
      <g fill="#59503f">
        <rect x="262" y="404" width="34" height="86" />
        <path d="M262 404q17-20 34 0z" />
        <rect x="299" y="420" width="24" height="70" />
        <path d="M299 420q12-15 24 0z" />
        <path d="M326 490v-38l28-18 28 18v38z" fill="#8c3f2c" />
      </g>
      <path d="M0 540 Q360 498 720 532 T1200 524 V700 H0z" fill="url(#womm-field)" />
      <g stroke="#7a5b22" strokeOpacity="0.35" strokeWidth="3" fill="none">
        <path d="M600 526 80 700M600 526 330 700M602 526 560 700M604 526 800 700M606 526 1040 700M608 526 1290 700" />
      </g>
    </svg>
  );
}
