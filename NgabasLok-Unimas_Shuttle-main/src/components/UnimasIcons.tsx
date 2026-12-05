import React from 'react';

export const NgabasLokPinTile: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#F4C430" />
    {/* Folded 3D campus map base */}
    <path d="M10 47 L24 37 L40 41 L54 35 L58 50 L41 55 L25 51 L8 55 Z" fill="#F1F3F5" stroke="#DEE2E6" strokeWidth="1.2" />
    <path d="M24 37 L25 51 L41 55 L40 41 Z" fill="#E9ECEF" />
    <path d="M14 49 Q27 42 48 45" fill="none" stroke="#FCC419" strokeWidth="2.4" strokeLinecap="round" />
    {/* Secondary blue pins */}
    <circle cx="20" cy="43" r="3.2" fill="#3B5BDB" />
    <circle cx="46" cy="44" r="3.2" fill="#3B5BDB" />
    {/* Signature crimson 3D map pin */}
    <path
      d="M32 10 C24.8 10 19 15.8 19 23 C19 32.5 32 45 32 45 C32 45 45 32.5 45 23 C45 15.8 39.2 10 32 10 Z"
      fill="#C92A2A"
    />
    <path
      d="M32 10 C25.5 10 20.5 15.2 20.5 22 C20.5 30.5 32 42 32 42 C32 42 43.5 30.5 43.5 22 C43.5 15.2 38.5 10 32 10 Z"
      fill="#E03131"
    />
    <circle cx="32" cy="22" r="5.2" fill="#FFFFFF" />
  </svg>
);

export const GaugeTileIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#3B5BDB" />
    <path d="M14 42 A18 18 0 0 1 23 26" stroke="#74B816" strokeWidth="7" fill="none" strokeLinecap="butt" />
    <path d="M24 25 A18 18 0 0 1 40 25" stroke="#F4C430" strokeWidth="7" fill="none" strokeLinecap="butt" />
    <path d="M41 26 A18 18 0 0 1 50 42" stroke="#E03131" strokeWidth="7" fill="none" strokeLinecap="butt" />
    <circle cx="32" cy="43" r="4.5" fill="#FFFFFF" />
    <path d="M32 43 L44 33" stroke="#212529" strokeWidth="3.2" strokeLinecap="round" />
  </svg>
);

export const CalendarTileIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#6BC5D2" />
    <rect x="16" y="18" width="32" height="32" rx="6" fill="#FFFFFF" />
    <rect x="16" y="18" width="32" height="10" rx="5" fill="#212529" />
    <rect x="22" y="13" width="4" height="9" rx="2" fill="#495057" />
    <rect x="38" y="13" width="4" height="9" rx="2" fill="#495057" />
    <text x="32" y="43" textAnchor="middle" fontSize="14" fontWeight="800" fill="#212529">
      MPP
    </text>
  </svg>
);

export const TimetableTileIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#212529" />
    <circle cx="32" cy="34" r="15" fill="#3B5BDB" stroke="#FFFFFF" strokeWidth="3" />
    <circle cx="20" cy="20" r="4" fill="#F4C430" />
    <circle cx="44" cy="20" r="4" fill="#F4C430" />
    <path d="M32 34 L32 25 M32 34 L39 37" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const SosAlarmTileIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#E03131" />
    <path
      d="M32 16 C25 16 21 21 21 28 L21 38 L16 43 L48 43 L43 38 L43 28 C43 21 39 16 32 16 Z"
      fill="#FFFFFF"
    />
    <circle cx="32" cy="47" r="3.5" fill="#F4C430" />
  </svg>
);

export const PassLimeTileIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#74B816" />
    <rect x="17" y="17" width="30" height="30" rx="5" fill="#FFFFFF" />
    <rect x="21" y="21" width="9" height="9" rx="1.5" fill="#212529" />
    <rect x="34" y="21" width="9" height="9" rx="1.5" fill="#212529" />
    <rect x="21" y="34" width="9" height="9" rx="1.5" fill="#212529" />
    <rect x="34" y="34" width="4" height="4" fill="#212529" />
    <rect x="39" y="39" width="4" height="4" fill="#212529" />
  </svg>
);
