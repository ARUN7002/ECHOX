import React from "react";
import type { TabId } from "../types";

interface BlueprintPlateProps {
  tab: TabId;
  slotId: string;
  sizeHint: string;
  caption: string;
  figLabel: string;
}

export const BlueprintPlate: React.FC<BlueprintPlateProps> = ({
  tab,
  slotId,
  sizeHint,
  caption,
  figLabel,
}) => {
  return (
    <figure className="relative blueprint-plate p-3 sm:p-4 overflow-hidden">
      <div className="flex items-center justify-between text-[11px] font-mono-tech text-[#4C5D8A] mb-2">
        <span>{figLabel}</span>
        <span>
          {slotId} · {sizeHint}
        </span>
      </div>

      <div className="relative bg-[#102359] border border-[#102359]/25 overflow-hidden">
        {tab === "story" && <StorySewingMachineSvg />}
        {tab === "join" && <JoinCounterSvg />}
        {tab === "desk" && <DeskPhoneWaveSvg />}
        {tab === "database" && <DatabaseArchiveSvg />}
        {tab === "settings" && <SettingsBobbinDialSvg />}
      </div>

      <figcaption className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 text-xs text-[#4C5D8A]">
        <span className="italic">{caption}</span>
        <span className="font-mono-tech text-[10px] tracking-wider uppercase text-[#8A6D27]">
          PHOTO SLOT: {slotId}
        </span>
      </figcaption>
    </figure>
  );
};

/* 1. Story: Vintage sewing machine + gold stitch contour lines */
function StorySewingMachineSvg() {
  return (
    <svg
      viewBox="0 0 640 360"
      className="w-full h-auto block"
      role="img"
      aria-label="Blueprint illustration of a tailoring sewing machine and gold stitch contours"
    >
      <defs>
        <pattern id="grid-story" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#F3EFE2" strokeOpacity="0.09" strokeWidth="0.7" />
        </pattern>
      </defs>
      <rect width="640" height="360" fill="#102359" />
      <rect width="640" height="360" fill="url(#grid-story)" />

      <path
        d="M -20 270 Q 120 215 240 258 T 490 220 T 660 250"
        fill="none"
        stroke="#C49A45"
        strokeWidth="1.2"
        strokeDasharray="6 4"
      />
      <path
        d="M -20 286 Q 130 232 250 272 T 500 236 T 660 264"
        fill="none"
        stroke="#C49A45"
        strokeOpacity="0.65"
        strokeWidth="0.9"
        strokeDasharray="3 4"
      />
      <path
        d="M 40 70 Q 180 30 330 85 T 610 55"
        fill="none"
        stroke="#C49A45"
        strokeOpacity="0.45"
        strokeWidth="0.9"
      />

      <rect x="86" y="48" width="468" height="252" fill="#183278" stroke="#F3EFE2" strokeOpacity="0.28" strokeWidth="1" />

      <g stroke="#F3EFE2" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="145" y="236" width="330" height="26" rx="3" fill="#102359" />
        <line x1="160" y1="248" x2="460" y2="248" strokeOpacity="0.45" strokeWidth="1" />
        <path d="M 405 236 L 405 130 Q 405 102 375 102 L 222 102 Q 198 102 198 128 L 198 164 L 226 164 L 226 138 Q 226 128 242 128 L 352 128 Q 368 128 368 148 L 368 236 Z" fill="#142C6B" />
        <rect x="192" y="164" width="38" height="22" fill="#102359" />
        <line x1="211" y1="186" x2="211" y2="228" strokeWidth="1.6" />
        <path d="M 196 228 L 226 228" stroke="#C49A45" strokeWidth="2.2" />
        <circle cx="436" cy="146" r="32" fill="#102359" />
        <circle cx="436" cy="146" r="22" strokeOpacity="0.6" strokeWidth="1.2" />
        <circle cx="436" cy="146" r="5" fill="#C49A45" stroke="none" />
        <line x1="348" y1="102" x2="348" y2="66" strokeWidth="1.5" />
        <rect x="336" y="70" width="24" height="26" fill="#102359" stroke="#C49A45" strokeWidth="1.4" />
        <line x1="336" y1="78" x2="360" y2="78" stroke="#C49A45" strokeWidth="0.9" />
        <line x1="336" y1="88" x2="360" y2="88" stroke="#C49A45" strokeWidth="0.9" />
        <path d="M 336 74 L 245 74 L 211 102 L 200 186" stroke="#C49A45" strokeWidth="1.1" strokeDasharray="4 3" />
      </g>

      <g fill="#F3EFE2" fontFamily="IBM Plex Mono, monospace" fontSize="10" opacity="0.85">
        <text x="102" y="72">12.9° N · 80.2° E · TAMIL NADU</text>
        <text x="102" y="290">STITCH GAUGE 4.0 MM · VOICE DISPATCH</text>
        <text x="456" y="290" fill="#C49A45">FIG. 01</text>
      </g>
    </svg>
  );
}

/* 2. Join: Tailor shop counter & chalk-marked pattern slate */
function JoinCounterSvg() {
  return (
    <svg
      viewBox="0 0 640 340"
      className="w-full h-auto block"
      role="img"
      aria-label="Blueprint illustration of a local shop counter and pattern slate"
    >
      <rect width="640" height="340" fill="#102359" />
      <path d="M 0 280 Q 190 235 340 270 T 640 242" fill="none" stroke="#C49A45" strokeWidth="1.1" strokeDasharray="5 4" />

      <g stroke="#F3EFE2" fill="none" strokeWidth="1.8">
        <polygon points="90,195 450,195 495,165 135,165" fill="#183278" />
        <rect x="90" y="195" width="360" height="92" fill="#142C6B" />
        <polygon points="450,195 495,165 495,257 450,287" fill="#0D1D49" />
        <rect x="150" y="170" width="95" height="20" fill="#F3EFE2" fillOpacity="0.14" stroke="#C49A45" strokeWidth="1.2" />
        <circle cx="315" cy="179" r="14" stroke="#C49A45" strokeWidth="1.5" fill="#102359" />
        <circle cx="315" cy="179" r="5" fill="#C49A45" stroke="none" />
        <rect x="115" y="215" width="90" height="22" rx="6" strokeOpacity="0.7" />
        <rect x="115" y="244" width="110" height="22" rx="6" strokeOpacity="0.7" />
        <rect x="260" y="215" width="160" height="52" strokeOpacity="0.45" strokeDasharray="4 3" />
      </g>

      <g stroke="#C49A45" fill="none" strokeWidth="1.2">
        <path d="M 520 55 L 585 55 L 585 170 L 555 170 L 555 95 L 520 95 Z" />
        <line x1="530" y1="68" x2="575" y2="68" strokeDasharray="2 3" />
      </g>

      <g fill="#F3EFE2" fontFamily="IBM Plex Mono, monospace" fontSize="10" opacity="0.85">
        <text x="90" y="54">COUNTER REGISTER · SHOP ACCESS</text>
        <text x="90" y="314">CUSTOMER · OWNER · STAFF</text>
      </g>
    </svg>
  );
}

/* 3. Desk: Handset with acoustic wave & tape measure */
function DeskPhoneWaveSvg() {
  return (
    <svg
      viewBox="0 0 640 320"
      className="w-full h-auto block"
      role="img"
      aria-label="Blueprint illustration of a phone with acoustic sound wave and tailor tape measure"
    >
      <rect width="640" height="320" fill="#102359" />

      <g transform="translate(0,228)">
        <rect x="30" y="0" width="580" height="38" fill="#F3EFE2" fillOpacity="0.12" stroke="#C49A45" strokeWidth="1.4" />
        {Array.from({ length: 28 }).map((_, idx) => {
          const x = 48 + idx * 20;
          const tall = idx % 5 === 0 ? 18 : 10;
          return (
            <line
              key={idx}
              x1={x}
              y1="0"
              x2={x}
              y2={tall}
              stroke="#C49A45"
              strokeWidth={idx % 5 === 0 ? "1.4" : "0.9"}
            />
          );
        })}
      </g>

      <g stroke="#F3EFE2" fill="none" strokeWidth="2">
        <rect x="78" y="42" width="124" height="170" rx="12" fill="#183278" />
        <rect x="90" y="60" width="100" height="122" fill="#102359" strokeOpacity="0.5" strokeWidth="1" />
        <circle cx="140" cy="197" r="6" stroke="#C49A45" />
        <rect x="131" y="92" width="18" height="32" rx="9" stroke="#C49A45" strokeWidth="1.6" />
        <path d="M 122 114 A 18 18 0 0 0 158 114" stroke="#C49A45" strokeWidth="1.5" />
        <line x1="140" y1="132" x2="140" y2="146" stroke="#C49A45" strokeWidth="1.5" />
      </g>

      <g stroke="#F3EFE2" strokeWidth="2" strokeLinecap="round">
        {[
          18, 34, 52, 26, 68, 86, 48, 72, 30, 62, 92, 44, 28, 56, 74, 38, 22, 48,
          30, 16,
        ].map((h, i) => {
          const x = 236 + i * 17;
          const y1 = 122 - h / 2;
          const y2 = 122 + h / 2;
          return (
            <line
              key={i}
              x1={x}
              y1={y1}
              x2={x}
              y2={y2}
              stroke={i % 3 === 0 ? "#C49A45" : "#F3EFE2"}
            />
          );
        })}
      </g>

      <g fill="#F3EFE2" fontFamily="IBM Plex Mono, monospace" fontSize="10" opacity="0.85">
        <text x="236" y="54">ACOUSTIC INTAKE · TA-IN / EN-IN</text>
        <text x="236" y="294">VOICE &amp; TEXT ORDER COUNTER</text>
      </g>
    </svg>
  );
}

/* 4. Database: Isolated shop ledger cabinet & export schema */
function DatabaseArchiveSvg() {
  return (
    <svg
      viewBox="0 0 640 310"
      className="w-full h-auto block"
      role="img"
      aria-label="Blueprint illustration of isolated shop ledger records and export schemas"
    >
      <rect width="640" height="310" fill="#102359" />
      <path d="M 40 250 Q 180 205 320 245 T 600 220" fill="none" stroke="#C49A45" strokeWidth="1.1" strokeDasharray="5 4" />

      {/* Three isolated shop cylinders/cards */}
      {[
        { x: 64, label: "CUSTOMERS" },
        { x: 244, label: "ORDERS" },
        { x: 424, label: "LEDGER" },
      ].map((box, i) => (
        <g key={i} transform={`translate(${box.x}, 62)`}>
          <rect x="0" y="0" width="152" height="162" fill="#183278" stroke="#F3EFE2" strokeWidth="1.6" />
          <line x1="0" y1="34" x2="152" y2="34" stroke="#C49A45" strokeWidth="1.3" />
          <line x1="16" y1="62" x2="136" y2="62" stroke="#F3EFE2" strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="16" y1="88" x2="120" y2="88" stroke="#F3EFE2" strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="16" y1="114" x2="130" y2="114" stroke="#F3EFE2" strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="16" y1="140" x2="98" y2="140" stroke="#C49A45" strokeOpacity="0.7" strokeWidth="1.2" />
          <text
            x="16"
            y="22"
            fill="#F3EFE2"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="11"
          >
            {box.label}
          </text>
        </g>
      ))}

      {/* Connector bridges */}
      <line x1="216" y1="143" x2="244" y2="143" stroke="#C49A45" strokeWidth="1.8" />
      <line x1="396" y1="143" x2="424" y2="143" stroke="#C49A45" strokeWidth="1.8" />

      <g fill="#F3EFE2" fontFamily="IBM Plex Mono, monospace" fontSize="10" opacity="0.85">
        <text x="64" y="274">ISOLATED PER SHOP ID · JSON / EXCEL CSV / SQL</text>
      </g>
    </svg>
  );
}

/* 5. Settings: Brass bobbin & bilingual dial plate */
function SettingsBobbinDialSvg() {
  return (
    <svg
      viewBox="0 0 640 300"
      className="w-full h-auto block"
      role="img"
      aria-label="Blueprint illustration of a sewing bobbin and Tamil-English calibration dial"
    >
      <rect width="640" height="300" fill="#102359" />
      <circle cx="210" cy="150" r="88" fill="#183278" stroke="#F3EFE2" strokeWidth="2" />
      <circle cx="210" cy="150" r="64" fill="none" stroke="#C49A45" strokeWidth="1.4" strokeDasharray="5 4" />
      <circle cx="210" cy="150" r="22" fill="#102359" stroke="#F3EFE2" strokeWidth="1.8" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const x1 = 210 + Math.cos(rad) * 70;
        const y1 = 150 + Math.sin(rad) * 70;
        const x2 = 210 + Math.cos(rad) * 86;
        const y2 = 150 + Math.sin(rad) * 86;
        return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#C49A45" strokeWidth="1.5" />;
      })}

      <g stroke="#F3EFE2" fill="none" strokeWidth="1.8">
        <rect x="355" y="75" width="215" height="150" fill="#142C6B" />
        <line x1="355" y1="150" x2="570" y2="150" strokeOpacity="0.4" />
        <circle cx="462" cy="112" r="14" stroke="#C49A45" />
        <circle cx="462" cy="188" r="14" stroke="#F3EFE2" strokeOpacity="0.5" />
      </g>
      <g fill="#F3EFE2" fontFamily="IBM Plex Mono, monospace" fontSize="11">
        <text x="382" y="116">EN · IN</text>
        <text x="382" y="192">TA · IN</text>
      </g>
    </svg>
  );
}
