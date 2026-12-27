import React from 'react';

export interface ClassCardGradientTheme {
  id: string;
  from: string;
  to: string;
  border: string;
  accent: string;
  accentSoft: string;
  chipBorder: string;
}

/**
 * 6 repeating soft gradients matching the Home page card family.
 * Dark navy (#0F1F3D) text provides strong >= 4.5:1 contrast on every card.
 * Strictly zero pink, rose, magenta, or fuchsia.
 */
export const CLASS_CARD_GRADIENTS: ClassCardGradientTheme[] = [
  {
    id: 'sky',
    from: '#A9CDF8',
    to: '#DCEBFD',
    border: '#9AC0F0',
    accent: '#2563EB',
    accentSoft: '#DBEAFE',
    chipBorder: 'rgba(37, 99, 235, 0.16)',
  },
  {
    id: 'teal',
    from: '#7CC8BC',
    to: '#DDEFE6',
    border: '#72BDB1',
    accent: '#0F766E',
    accentSoft: '#CCFBF1',
    chipBorder: 'rgba(15, 118, 110, 0.16)',
  },
  {
    id: 'peach',
    from: '#FBD3B0',
    to: '#FDEBDA',
    border: '#F0C49E',
    accent: '#C25E12',
    accentSoft: '#FFEDD5',
    chipBorder: 'rgba(194, 94, 18, 0.16)',
  },
  {
    id: 'orange',
    from: '#F7A55A',
    to: '#FBD7B0',
    border: '#EC9A4F',
    accent: '#B45309',
    accentSoft: '#FEF3C7',
    chipBorder: 'rgba(180, 83, 9, 0.18)',
  },
  {
    id: 'lavender',
    from: '#CFC8F5',
    to: '#E9E5FB',
    border: '#BEB5EC',
    accent: '#5B46C8',
    accentSoft: '#EDE9FE',
    chipBorder: 'rgba(91, 70, 200, 0.16)',
  },
  {
    id: 'mint',
    from: '#BFE8CF',
    to: '#E3F5EA',
    border: '#A9DBC0',
    accent: '#15803D',
    accentSoft: '#DCFCE7',
    chipBorder: 'rgba(21, 128, 61, 0.16)',
  },
];

export type ClassLevelGroup = 'early' | 'primary' | 'middle' | 'senior';

export function getClassLevelGroup(className: string): ClassLevelGroup {
  const name = className.trim().toLowerCase();
  if (
    name.includes('play') ||
    name.includes('nursery') ||
    name === 'kg' ||
    name.includes('kinder') ||
    name.includes('prep')
  ) {
    return 'early';
  }

  const numMatch = name.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    if (name.includes('year')) return 'senior';
    if (num >= 1 && num <= 5) return 'primary';
    if (num >= 6 && num <= 8) return 'middle';
    if (num >= 9) return 'senior';
  }

  if (name.includes('matric') || name.includes('o-level') || name.includes('a-level') || name.includes('fsc') || name.includes('ics')) {
    return 'senior';
  }
  return 'primary';
}

interface ClassLevelPictureProps {
  classNameLabel: string;
  imageUrl?: string;
  accentColor: string;
  size?: 'md' | 'lg';
}

/**
 * 72x72 rounded square picture box (white 60% background) showing either the
 * uploaded class photo (object-cover) or a clean flat inline SVG by grade level.
 */
export const ClassLevelPicture: React.FC<ClassLevelPictureProps> = ({
  classNameLabel,
  imageUrl,
  accentColor,
  size = 'md',
}) => {
  const boxSize = size === 'lg' ? 'w-20 h-20' : 'w-[72px] h-[72px]';
  const group = getClassLevelGroup(classNameLabel);

  if (imageUrl) {
    return (
      <div
        className={`${boxSize} rounded-[14px] overflow-hidden shrink-0 border border-white/80 bg-white/60 shadow-sm`}
      >
        <img
          src={imageUrl}
          alt={`${classNameLabel} picture`}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${boxSize} rounded-[14px] shrink-0 border border-white/80 flex items-center justify-center shadow-sm`}
      style={{ backgroundColor: 'rgba(255, 255, 255, 0.65)' }}
      aria-hidden="true"
    >
      {group === 'early' && (
        /* Building blocks illustration for Playgroup / Nursery / KG */
        <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none">
          <rect x="8" y="34" width="22" height="22" rx="4" fill={accentColor} fillOpacity="0.9" />
          <rect x="12" y="38" width="14" height="14" rx="2" fill="#FFFFFF" fillOpacity="0.28" />
          <text x="19" y="49" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            A
          </text>
          <rect x="34" y="34" width="22" height="22" rx="4" fill={accentColor} fillOpacity="0.62" />
          <rect x="38" y="38" width="14" height="14" rx="2" fill="#FFFFFF" fillOpacity="0.32" />
          <text x="45" y="49" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            B
          </text>
          <rect x="21" y="10" width="22" height="22" rx="4" fill={accentColor} fillOpacity="0.78" />
          <circle cx="32" cy="21" r="5" fill="#FFFFFF" fillOpacity="0.88" />
          <circle cx="14" cy="18" r="2.5" fill={accentColor} fillOpacity="0.35" />
          <circle cx="50" cy="22" r="2" fill={accentColor} fillOpacity="0.35" />
        </svg>
      )}

      {group === 'primary' && (
        /* Backpack and books illustration for Class 1 - 5 */
        <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none">
          <path d="M24 14C24 10.6863 26.6863 8 30 8H34C37.3137 8 40 10.6863 40 14V18H24V14Z" stroke={accentColor} strokeWidth="3.5" strokeLinecap="round" />
          <rect x="13" y="20" width="38" height="36" rx="10" fill={accentColor} fillOpacity="0.86" />
          <rect x="19" y="34" width="26" height="16" rx="4" fill="#FFFFFF" fillOpacity="0.9" />
          <rect x="22" y="39" width="20" height="3" rx="1.5" fill={accentColor} fillOpacity="0.45" />
          <rect x="22" y="44" width="13" height="2.5" rx="1.25" fill={accentColor} fillOpacity="0.32" />
          <rect x="19" y="26" width="26" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.55" />
          <rect x="8" y="30" width="5" height="16" rx="2.5" fill={accentColor} fillOpacity="0.5" />
          <rect x="51" y="30" width="5" height="16" rx="2.5" fill={accentColor} fillOpacity="0.5" />
        </svg>
      )}

      {group === 'middle' && (
        /* Science flask and notebook illustration for Class 6 - 8 */
        <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none">
          <rect x="10" y="14" width="24" height="40" rx="4" fill={accentColor} fillOpacity="0.22" stroke={accentColor} strokeWidth="2.5" />
          <line x1="16" y1="24" x2="28" y2="24" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="16" y1="31" x2="26" y2="31" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="16" y1="38" x2="24" y2="38" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M38 14H50V26L57 46C58.2 49.4 55.7 53 52 53H36C32.3 53 29.8 49.4 31 46L38 26V14Z" fill="#FFFFFF" stroke={accentColor} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M34 39H54L56.2 45.6C57.1 48.2 55.2 51 52.4 51H35.6C32.8 51 30.9 48.2 31.8 45.6L34 39Z" fill={accentColor} fillOpacity="0.88" />
          <rect x="35" y="11" width="18" height="4" rx="2" fill={accentColor} />
          <circle cx="42" cy="31" r="2.2" fill={accentColor} fillOpacity="0.5" />
          <circle cx="47" cy="24" r="1.8" fill={accentColor} fillOpacity="0.4" />
        </svg>
      )}

      {group === 'senior' && (
        /* Graduation cap and laptop illustration for Class 9 - 10 */
        <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none">
          <path d="M32 8L56 19L32 30L8 19L32 8Z" fill={accentColor} fillOpacity="0.92" />
          <path d="M18 24V31C18 33.8 24.3 36.5 32 36.5C39.7 36.5 46 33.8 46 31V24L32 30.2L18 24Z" fill={accentColor} fillOpacity="0.65" />
          <path d="M52 21V31" stroke={accentColor} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="52" cy="33" r="2.5" fill={accentColor} />
          <rect x="14" y="39" width="36" height="14" rx="3" fill="#FFFFFF" stroke={accentColor} strokeWidth="2.4" />
          <line x1="21" y1="45" x2="36" y2="45" stroke={accentColor} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.55" />
          <line x1="21" y1="49" x2="30" y2="49" stroke={accentColor} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.35" />
          <rect x="8" y="53" width="48" height="4" rx="2" fill={accentColor} fillOpacity="0.88" />
        </svg>
      )}
    </div>
  );
};
