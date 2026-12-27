import React from 'react';
import { CertificateDesignStyle, CertificateTemplate } from '../types/school';

export const CERTIFICATE_STYLE_OPTIONS: { value: CertificateDesignStyle; label: string }[] = [
  { value: 'navy-gold-wave', label: 'Navy & Gold Wave Ribbon' },
  { value: 'burgundy-arch', label: 'Royal Burgundy & Gold Arch' },
  { value: 'emerald-wave', label: 'Emerald Wave & Award Seal' },
  { value: 'charcoal-crimson', label: 'Charcoal & Crimson Curve' },
  { value: 'geometric-red-navy', label: 'Red & Navy Geometric Stripes' },
  { value: 'vintage-lace', label: 'Vintage Gold Lace Parchment' },
  { value: 'cobalt-modern', label: 'Emerald & Cobalt Modern' },
  { value: 'classic-crest', label: 'Classic Institutional Frame' },
  { value: 'royal-sapphire-crest', label: 'Royal Sapphire & Gold Crest' },
  { value: 'ivory-gold-filigree', label: 'Ivory & Gold Filigree Medallion' },
  { value: 'teal-copper-horizon', label: 'Teal & Brushed Copper Horizon' },
  { value: 'obsidian-platinum', label: 'Obsidian & Platinum Executive' },
  { value: 'imperial-maroon-gold', label: 'Imperial Maroon & Laurel Pillars' },
  { value: 'forest-laurel-classic', label: 'Forest Green Botanical Laurel' },
  { value: 'midnight-starlight', label: 'Midnight Indigo & Starburst Gold' },
  { value: 'rosewood-ivory-diploma', label: 'Rosewood & Ivory Heritage Diploma' },
  { value: 'azure-ribbon-modern', label: 'Azure & Royal Geometric Ribbon' },
  { value: 'amber-bronze-medallion', label: 'Amber & Bronze Heritage Rosette' },
  { value: 'slate-emerald-minimal', label: 'Architectural Slate & Emerald' },
  { value: 'pearl-navy-academic', label: 'Pearl White Braided Navy Academic' },
];

interface CertificateArtworkProps {
  template: CertificateTemplate;
  schoolName: string;
  logoUrl: string;
  tagline: string;
  address: string;
  registrationNumber: string;
  principalName: string;
  principalSignatureText: string;
  principalSignatureImage?: string;
  recipientName: string;
  bodyText: string;
  remarks?: string;
  serialNo: string;
  admissionNo?: string;
  className?: string;
  academicYear?: string;
  issueDate?: string;
  compact?: boolean;
  sizeOverride?: CertificateTemplate['layout'];
}

const AwardBadgeSvg: React.FC<{
  primary: string;
  secondary?: string;
  compact?: boolean;
  small?: boolean;
  label?: string;
}> = ({ primary, secondary = '#D4A23C', compact, small, label = 'AWARD' }) => {
  const size = compact ? 34 : small ? 52 : 74;
  return (
    <svg data-cert-seal="true" width={size} height={size * 1.18} viewBox="0 0 80 96" className="shrink-0 drop-shadow-sm">
      {/* Hanging ribbons */}
      <polygon points="24,52 14,92 28,82 36,92 40,56" fill={primary} />
      <polygon points="56,52 66,92 52,82 44,92 40,56" fill={primary} opacity="0.88" />
      {/* Scalloped starburst seal */}
      <circle cx="40" cy="36" r="26" fill={secondary} />
      <circle cx="40" cy="36" r="21" fill="none" stroke="#FFF6D6" strokeWidth="1.5" strokeDasharray="3 2" />
      <circle cx="40" cy="36" r="17" fill={primary} />
      <text
        x="40"
        y="34"
        textAnchor="middle"
        fill="#FCE7A2"
        fontSize="7.5"
        fontWeight="700"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        BEST
      </text>
      <text
        x="40"
        y="43"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="7"
        fontWeight="700"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {label}
      </text>
    </svg>
  );
};

export const CertificateArtwork: React.FC<CertificateArtworkProps> = ({
  template,
  schoolName,
  logoUrl,
  tagline,
  address,
  registrationNumber,
  principalName,
  principalSignatureText,
  principalSignatureImage,
  recipientName,
  bodyText,
  remarks,
  serialNo,
  admissionNo,
  className,
  academicYear,
  issueDate,
  compact = false,
  sizeOverride,
}) => {
  const style: CertificateDesignStyle = template.designStyle || 'classic-crest';
  const effectiveLayout = sizeOverride || template.layout;
  const is4x4 = effectiveLayout === '4x4 Square';
  const isLandscape = effectiveLayout === 'A4 Landscape';
  const accent = template.accentColor || '#13294B';

  const shortTitle = template.name.split('—')[0].trim().toUpperCase();
  const displayTitle = shortTitle.includes('CERTIFICATE') ? shortTitle : template.name;

  // Compact mode uses scaled framing; Full mode renders print-ready A4 or 4x4 square container
  const minH = compact
    ? is4x4
      ? '215px'
      : isLandscape
      ? '185px'
      : '235px'
    : is4x4
    ? '420px'
    : isLandscape
    ? '460px'
    : '620px';

  // Per-design SVG backdrop overlays (tagged with data-cert-bg="true" for exact PDF capture)
  const renderBackgroundLayerRaw = () => {
    switch (style) {
      case 'navy-gold-wave':
        return (
          <svg
            viewBox="0 0 800 560"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <rect width="800" height="560" fill="#FCFBF8" />
            {/* Subtle diagonal guilloche wave lines */}
            <path d="M0,260 Q280,170 560,260 T800,240" fill="none" stroke="#E5D5B5" strokeWidth="1" opacity="0.65" />
            <path d="M0,285 Q280,195 560,285 T800,265" fill="none" stroke="#E5D5B5" strokeWidth="1" opacity="0.55" />
            <path d="M0,310 Q280,220 560,310 T800,290" fill="none" stroke="#E5D5B5" strokeWidth="1" opacity="0.45" />
            {/* Left vertical navy & gold ribbon */}
            <rect x="38" y="0" width="54" height="560" fill="#13294B" />
            <rect x="92" y="0" width="5" height="560" fill="#D4A23C" />
            {/* Top sweeping navy & gold wave */}
            <path d="M0,0 L800,0 L800,155 Q560,95 360,165 Q175,230 0,190 Z" fill="#13294B" />
            <path d="M0,190 Q175,230 360,165 Q560,95 800,155 L800,172 Q565,112 365,180 Q175,248 0,205 Z" fill="#D4A23C" />
          </svg>
        );

      case 'burgundy-arch':
        return (
          <svg
            viewBox="0 0 800 560"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <defs>
              <linearGradient id="burgBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#6D083B" />
                <stop offset="50%" stopColor="#A6185F" />
                <stop offset="100%" stopColor="#5C0531" />
              </linearGradient>
            </defs>
            <rect width="800" height="560" fill="url(#burgBg)" />
            {/* White parchment inner card with double gold frame */}
            <rect x="28" y="24" width="744" height="512" fill="#FFFDF9" stroke="#D4A23C" strokeWidth="6" />
            <rect x="40" y="36" width="720" height="488" fill="none" stroke="#E8CC7E" strokeWidth="1.5" />
            {/* Concentric faint watermark rings */}
            <circle cx="400" cy="280" r="180" fill="none" stroke="#EEDFB8" strokeWidth="1" />
            <circle cx="400" cy="280" r="145" fill="none" stroke="#EEDFB8" strokeWidth="1" />
            {/* Left & Right Royal Arches */}
            <path d="M28,175 Q92,280 28,390 Z" fill="#8B0E4E" stroke="#D4A23C" strokeWidth="5" />
            <path d="M772,175 Q708,280 772,390 Z" fill="#8B0E4E" stroke="#D4A23C" strokeWidth="5" />
          </svg>
        );

      case 'emerald-wave':
        return (
          <svg
            viewBox="0 0 800 560"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <rect width="800" height="560" fill="#FFFFFF" />
            {/* Top-right emerald & gold waves */}
            <path d="M350,0 L800,0 L800,195 Q660,115 520,65 Q410,25 350,0 Z" fill="#0B6B5C" />
            <path d="M405,0 Q575,55 800,155 L800,175 Q560,72 375,0 Z" fill="#E6B84C" />
            {/* Bottom-left emerald & gold waves */}
            <path d="M0,385 Q180,475 470,560 L0,560 Z" fill="#0B6B5C" />
            <path d="M0,368 Q195,465 510,560 L470,560 Q180,475 0,385 Z" fill="#E6B84C" />
            <rect x="20" y="18" width="760" height="524" fill="none" stroke="#D8E8E4" strokeWidth="1.5" />
          </svg>
        );

      case 'charcoal-crimson':
        return (
          <svg
            viewBox="0 0 800 560"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <defs>
              <radialGradient id="slateGrad" cx="55%" cy="50%" r="65%">
                <stop offset="0%" stopColor="#F5F5F7" />
                <stop offset="100%" stopColor="#D9DCE2" />
              </radialGradient>
            </defs>
            <rect width="800" height="560" fill="url(#slateGrad)" />
            {/* Left sweeping charcoal and crimson curves */}
            <path d="M0,0 L145,0 Q45,270 115,560 L0,560 Z" fill="#1F2937" />
            <path d="M55,0 L105,0 Q25,260 95,560 L40,560 Q-5,260 55,0 Z" fill="#8E1A22" />
            <path d="M106,0 L114,0 Q34,260 104,560 L96,560 Q26,260 106,0 Z" fill="#C9A24B" />
            {/* Bottom-left geometric dark corner */}
            <polygon points="0,415 170,560 0,560" fill="#111827" opacity="0.92" />
          </svg>
        );

      case 'geometric-red-navy':
        return (
          <svg
            viewBox="0 0 800 560"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <rect width="800" height="560" fill="#FFFFFF" />
            <rect x="34" y="28" width="732" height="504" fill="none" stroke="#C81E2B" strokeWidth="1.5" />
            {/* Top-right layered stripes */}
            <polygon points="560,0 800,0 800,210" fill="#14213D" />
            <polygon points="620,0 665,0 800,120 800,160" fill="#C81E2B" />
            <polygon points="685,0 710,0 800,78 800,98" fill="#F59E0B" />
            {/* Bottom-left layered stripes */}
            <polygon points="0,350 240,560 0,560" fill="#C81E2B" />
            <polygon points="0,405 180,560 135,560 0,445" fill="#14213D" />
            <polygon points="0,460 115,560 90,560 0,482" fill="#F59E0B" />
          </svg>
        );

      case 'vintage-lace':
        return (
          <svg
            viewBox="0 0 800 560"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <rect width="800" height="560" fill="#FAF6EA" />
            {/* Lace frame outer + scalloped border */}
            <rect x="18" y="16" width="764" height="528" fill="none" stroke="#C9A45C" strokeWidth="14" strokeDasharray="8 6" />
            <rect x="30" y="28" width="740" height="504" fill="#FCF9F0" stroke="#B8892E" strokeWidth="2.5" />
            <rect x="40" y="38" width="720" height="484" fill="none" stroke="#D8BE83" strokeWidth="1.2" />
            {/* Subtle vintage watermark medallion */}
            <circle cx="400" cy="280" r="140" fill="#EFE4C4" opacity="0.45" />
            <circle cx="400" cy="280" r="115" fill="none" stroke="#D2B473" strokeWidth="1.5" strokeDasharray="4 4" />
          </svg>
        );

      case 'cobalt-modern':
        return (
          <svg
            viewBox="0 0 800 560"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <rect width="800" height="560" fill="#F6F8FA" />
            {/* Subtle angled wave layers */}
            <path d="M0,420 Q340,340 800,470 L800,560 L0,560 Z" fill="#E9EFF4" />
            <path d="M0,475 Q410,395 800,515 L800,560 L0,560 Z" fill="#DCE6EE" />
            {/* Top-right emerald & navy modern corner */}
            <polygon points="620,0 800,0 800,140" fill="#1E3A8A" />
            <polygon points="710,0 800,0 800,205 745,140" fill="#15803D" />
          </svg>
        );

      case 'royal-sapphire-crest':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#FDFCF9" />
            <rect x="20" y="18" width="760" height="524" fill="none" stroke="#1E3A8A" strokeWidth="5" />
            <rect x="30" y="28" width="740" height="504" fill="none" stroke="#D4A23C" strokeWidth="1.8" />
            <polygon points="0,0 165,0 0,145" fill="#0F295C" />
            <polygon points="0,0 120,0 0,105" fill="#D4A23C" opacity="0.9" />
            <polygon points="800,560 635,560 800,415" fill="#0F295C" />
            <polygon points="800,560 680,560 800,455" fill="#D4A23C" opacity="0.9" />
          </svg>
        );

      case 'ivory-gold-filigree':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#FBF7EB" />
            <rect x="22" y="20" width="756" height="520" fill="none" stroke="#B68A2D" strokeWidth="4" />
            <rect x="32" y="30" width="736" height="500" fill="none" stroke="#D8BA70" strokeWidth="1.2" strokeDasharray="6 4" />
            <circle cx="40" cy="38" r="14" fill="none" stroke="#B68A2D" strokeWidth="2" />
            <circle cx="760" cy="38" r="14" fill="none" stroke="#B68A2D" strokeWidth="2" />
            <circle cx="40" cy="522" r="14" fill="none" stroke="#B68A2D" strokeWidth="2" />
            <circle cx="760" cy="522" r="14" fill="none" stroke="#B68A2D" strokeWidth="2" />
            <circle cx="400" cy="280" r="165" fill="none" stroke="#EADCB8" strokeWidth="1.5" />
          </svg>
        );

      case 'teal-copper-horizon':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#FFFFFF" />
            <path d="M0,0 L800,0 L800,88 Q460,128 0,72 Z" fill="#0D6E6E" />
            <path d="M0,72 Q460,128 800,88 L800,100 Q460,140 0,84 Z" fill="#C87D4B" />
            <path d="M0,492 Q420,445 800,504 L800,560 L0,560 Z" fill="#0D6E6E" opacity="0.12" />
            <rect x="24" y="20" width="752" height="520" fill="none" stroke="#C87D4B" strokeWidth="1.2" opacity="0.6" />
          </svg>
        );

      case 'obsidian-platinum':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#F8FAFC" />
            <rect x="20" y="18" width="760" height="524" fill="none" stroke="#1E293B" strokeWidth="4" />
            <rect x="30" y="28" width="740" height="504" fill="none" stroke="#94A3B8" strokeWidth="1.5" />
            <polygon points="0,0 130,0 0,130" fill="#0F172A" />
            <polygon points="800,0 670,0 800,130" fill="#0F172A" />
            <polygon points="0,560 130,560 0,430" fill="#334155" />
            <polygon points="800,560 670,560 800,430" fill="#334155" />
          </svg>
        );

      case 'imperial-maroon-gold':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#FFFDFB" />
            <rect x="0" y="0" width="44" height="560" fill="#6F1426" />
            <rect x="44" y="0" width="6" height="560" fill="#D4A23C" />
            <rect x="756" y="0" width="44" height="560" fill="#6F1426" />
            <rect x="750" y="0" width="6" height="560" fill="#D4A23C" />
            <rect x="64" y="22" width="672" height="516" fill="none" stroke="#D4A23C" strokeWidth="2" />
          </svg>
        );

      case 'forest-laurel-classic':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#F9FBF8" />
            <rect x="18" y="16" width="764" height="528" fill="none" stroke="#1B4D3E" strokeWidth="6" />
            <rect x="30" y="28" width="740" height="504" fill="none" stroke="#C59B38" strokeWidth="1.5" />
            <path d="M18,75 L75,16 L96,16 L18,96 Z" fill="#C59B38" />
            <path d="M782,75 L725,16 L704,16 L782,96 Z" fill="#C59B38" />
            <path d="M18,485 L75,544 L96,544 L18,464 Z" fill="#C59B38" />
            <path d="M782,485 L725,544 L704,544 L782,464 Z" fill="#C59B38" />
          </svg>
        );

      case 'midnight-starlight':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#FFFFFF" />
            <rect x="0" y="0" width="800" height="120" fill="#172554" />
            <rect x="0" y="120" width="800" height="6" fill="#EAB308" />
            <polygon points="620,0 800,0 800,120 710,120" fill="#1E3A8A" />
            <rect x="24" y="142" width="752" height="394" fill="none" stroke="#CBD5E1" strokeWidth="1.5" />
          </svg>
        );

      case 'rosewood-ivory-diploma':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#FBF8F3" />
            <rect x="16" y="16" width="768" height="528" fill="none" stroke="#5E2129" strokeWidth="8" />
            <rect x="30" y="30" width="740" height="500" fill="none" stroke="#C89F5D" strokeWidth="2" />
            <rect x="38" y="38" width="724" height="484" fill="none" stroke="#5E2129" strokeWidth="0.8" opacity="0.5" />
          </svg>
        );

      case 'azure-ribbon-modern':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#F8FBFF" />
            <polygon points="0,0 240,0 0,210" fill="#0284C7" opacity="0.92" />
            <polygon points="0,0 165,0 0,145" fill="#1E3A8A" />
            <polygon points="800,560 560,560 800,350" fill="#0284C7" opacity="0.92" />
            <polygon points="800,560 640,560 800,420" fill="#F59E0B" opacity="0.9" />
            <rect x="30" y="26" width="740" height="508" fill="none" stroke="#BAE6FD" strokeWidth="1.5" />
          </svg>
        );

      case 'amber-bronze-medallion':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#FFFDF8" />
            <rect x="20" y="18" width="760" height="524" fill="none" stroke="#92400E" strokeWidth="5" />
            <rect x="30" y="28" width="740" height="504" fill="none" stroke="#D97706" strokeWidth="1.5" />
            <path d="M0,455 Q200,515 410,560 L0,560 Z" fill="#B45309" opacity="0.14" />
            <path d="M800,105 Q600,45 390,0 L800,0 Z" fill="#B45309" opacity="0.14" />
          </svg>
        );

      case 'slate-emerald-minimal':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#FFFFFF" />
            <rect x="24" y="22" width="752" height="516" fill="none" stroke="#334155" strokeWidth="2.5" />
            <rect x="24" y="22" width="120" height="10" fill="#0D9488" />
            <rect x="656" y="22" width="120" height="10" fill="#0D9488" />
            <rect x="24" y="528" width="120" height="10" fill="#0D9488" />
            <rect x="656" y="528" width="120" height="10" fill="#0D9488" />
          </svg>
        );

      case 'pearl-navy-academic':
        return (
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
            <rect width="800" height="560" fill="#FAFAFA" />
            <rect x="18" y="18" width="764" height="524" fill="none" stroke="#1E293B" strokeWidth="5" />
            <rect x="28" y="28" width="744" height="504" fill="none" stroke="#1E3A8A" strokeWidth="2" strokeDasharray="10 4" />
            <rect x="36" y="36" width="728" height="488" fill="none" stroke="#D4A23C" strokeWidth="1.2" />
          </svg>
        );

      case 'classic-crest':
      default:
        return (
          <svg
            viewBox="0 0 800 560"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <rect width="800" height="560" fill="#FFFFFF" />
            <rect x="18" y="18" width="764" height="524" fill="none" stroke={accent} strokeWidth="4" />
            <rect x="28" y="28" width="744" height="504" fill="none" stroke={accent} strokeWidth="1.2" opacity="0.55" />
          </svg>
        );
    }
  };

  const renderBackgroundLayer = () => {
    const el = renderBackgroundLayerRaw();
    return React.cloneElement(el, { 'data-cert-bg': 'true' } as React.SVGAttributes<SVGSVGElement>);
  };

  // Typography accent & alignment tweaks per style
  const isLeftRibbon = style === 'navy-gold-wave' || style === 'charcoal-crimson';
  const isDoubleSidePillar = style === 'imperial-maroon-gold';
  const isBurgundy = style === 'burgundy-arch';
  const isTopDarkNavy =
    style === 'navy-gold-wave' || style === 'teal-copper-horizon' || style === 'midnight-starlight';
  const titleColor =
    style === 'geometric-red-navy'
      ? '#C81E2B'
      : style === 'emerald-wave'
      ? '#0B6B5C'
      : style === 'vintage-lace' || style === 'ivory-gold-filigree'
      ? '#7C5816'
      : style === 'cobalt-modern' || style === 'royal-sapphire-crest' || style === 'pearl-navy-academic'
      ? '#1E3A8A'
      : style === 'charcoal-crimson' || style === 'obsidian-platinum'
      ? '#111827'
      : style === 'imperial-maroon-gold' || style === 'rosewood-ivory-diploma'
      ? '#6F1426'
      : style === 'forest-laurel-classic'
      ? '#1B4D3E'
      : style === 'teal-copper-horizon' || style === 'slate-emerald-minimal'
      ? '#0D6E6E'
      : style === 'azure-ribbon-modern'
      ? '#0369A1'
      : style === 'amber-bronze-medallion'
      ? '#92400E'
      : style === 'midnight-starlight'
      ? '#172554'
      : accent;

  if (compact) {
    return (
      <div
        className="relative overflow-hidden rounded-[8px] border border-[#D9D9D3] bg-white select-none shadow-sm"
        style={{ minHeight: minH }}
      >
        {renderBackgroundLayer()}
        <div
          className={`relative z-10 h-full flex flex-col justify-between ${
            isLeftRibbon ? 'pl-11 pr-4 py-3.5' : 'px-5 py-4'
          }`}
          style={{ minHeight: minH }}
        >
          {/* Top header */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <img
                src={logoUrl}
                alt={schoolName}
                className="w-6 h-6 rounded bg-white/90 p-0.5 object-contain border border-black/10"
                referrerPolicy="no-referrer"
              />
              <span
                className="text-[9px] font-bold uppercase tracking-wider truncate max-w-[140px]"
                style={{ color: isTopDarkNavy ? '#FCE7A2' : '#1E2229' }}
              >
                {schoolName}
              </span>
            </div>
            {(style === 'emerald-wave' || style === 'cobalt-modern') && (
              <AwardBadgeSvg
                primary={style === 'emerald-wave' ? '#0B6B5C' : '#1E3A8A'}
                secondary={style === 'emerald-wave' ? '#E6B84C' : '#CBD5E1'}
                compact
              />
            )}
          </div>

          {/* Center title & recipient preview */}
          <div className={`my-auto text-center ${isTopDarkNavy ? 'pt-3' : ''}`}>
            <p
              className="text-[11px] font-bold uppercase tracking-wider leading-tight"
              style={{ color: isTopDarkNavy ? '#13294B' : titleColor }}
            >
              {displayTitle}
            </p>
            <p className="text-[8px] text-[#6B7078] mt-0.5 uppercase tracking-widest">
              {template.subtitle || 'Presented To'}
            </p>
            <p
              className="text-sm font-bold italic mt-1"
              style={{
                fontFamily: 'Georgia, serif',
                color: style === 'geometric-red-navy' ? '#C81E2B' : '#1E2229',
              }}
            >
              {recipientName}
            </p>
            <div className="w-24 h-px bg-[#1E2229]/25 mx-auto mt-1" />
          </div>

          {/* Bottom seal + mini sig */}
          <div className="flex items-end justify-between text-[8px] text-[#6B7078]">
            <span>{issueDate || '2026-12-16'}</span>
            {(style === 'navy-gold-wave' ||
              style === 'burgundy-arch' ||
              style === 'charcoal-crimson' ||
              style === 'geometric-red-navy' ||
              style === 'vintage-lace') && (
              <AwardBadgeSvg
                primary={
                  style === 'vintage-lace' || style === 'geometric-red-navy'
                    ? '#B91C1C'
                    : style === 'burgundy-arch'
                    ? '#1F2937'
                    : '#13294B'
                }
                secondary="#D4A23C"
                compact
              />
            )}
            <span>Principal</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-[6px] bg-white border border-[#D9D9D3] shadow-sm text-[#1E2229] ${
        is4x4 ? 'aspect-square max-w-[430px] mx-auto w-full' : ''
      }`}
      style={is4x4 ? undefined : { minHeight: minH }}
    >
      {renderBackgroundLayer()}

      <div
        className={`relative z-10 flex flex-col justify-between h-full ${
          is4x4
            ? isLeftRibbon
              ? 'pl-14 pr-5 py-5'
              : isDoubleSidePillar
              ? 'px-10 py-5'
              : 'px-6 py-5'
            : isLeftRibbon
            ? 'pl-24 sm:pl-28 pr-8 sm:pr-10 py-8 sm:py-10'
            : isDoubleSidePillar
            ? 'px-16 sm:px-20 py-9 sm:py-11'
            : isBurgundy
            ? 'px-12 sm:px-16 py-10 sm:py-12'
            : 'px-8 sm:px-12 py-8 sm:py-10'
        }`}
        style={is4x4 ? { minHeight: '100%' } : { minHeight: minH }}
      >
        {/* Header: School Crest + Name + Serial */}
        <div
          className={`flex items-start justify-between gap-3 ${is4x4 ? 'pb-2' : 'pb-4'} ${
            isTopDarkNavy ? 'text-white' : 'border-b border-[#E6E6E1]/80'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`${
                is4x4 ? 'w-9 h-9 rounded-lg' : 'w-14 h-14 rounded-xl'
              } border border-black/10 bg-white p-1 flex items-center justify-center shrink-0 shadow-xs`}
            >
              <img
                src={logoUrl}
                alt={schoolName}
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <h2
                className={`font-display font-bold tracking-tight ${
                  is4x4 ? 'text-xs sm:text-sm' : 'text-lg sm:text-xl'
                }`}
                style={{ color: isTopDarkNavy ? '#FFFFFF' : '#1E2229' }}
              >
                {schoolName}
              </h2>
              {!is4x4 && (
                <p
                  className="text-[11px] mt-0.5"
                  style={{ color: isTopDarkNavy ? '#E2E8F0' : '#6B7078' }}
                >
                  {tagline}
                </p>
              )}
              <p
                className={`${is4x4 ? 'text-[9px]' : 'text-[10px]'} tabular-nums`}
                style={{ color: isTopDarkNavy ? '#CBD5E1' : '#6B7078' }}
              >
                {is4x4 ? `Reg: ${registrationNumber}` : `${address} · Reg: ${registrationNumber}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="text-right">
              <p
                className={`${is4x4 ? 'text-[8px]' : 'text-[10px]'} font-semibold uppercase tracking-[0.06em]`}
                style={{ color: isTopDarkNavy ? '#F2D27A' : '#6B7078' }}
              >
                Serial No.
              </p>
              <p
                className={`${is4x4 ? 'text-[10px]' : 'text-xs'} font-semibold tabular-nums mt-0.5`}
                style={{ color: isTopDarkNavy ? '#FFFFFF' : '#1E2229' }}
              >
                {serialNo}
              </p>
            </div>
            {(style === 'emerald-wave' || style === 'cobalt-modern') && (
              <AwardBadgeSvg
                primary={style === 'emerald-wave' ? '#0B6B5C' : '#1E3A8A'}
                secondary={style === 'emerald-wave' ? '#E6B84C' : '#CBD5E1'}
                small={is4x4}
              />
            )}
          </div>
        </div>

        {/* Center Citation */}
        <div className={`my-auto text-center ${is4x4 ? 'py-2 space-y-2' : 'py-6 space-y-4'} ${isTopDarkNavy ? (is4x4 ? 'pt-4' : 'pt-10') : ''}`}>
          <div>
            <p
              className={`${is4x4 ? 'text-[9px]' : 'text-[11px]'} font-semibold uppercase tracking-[0.14em] mb-0.5`}
              style={{ color: style === 'vintage-lace' ? '#9B7020' : titleColor }}
            >
              {template.subtitle || 'Official Institutional Certificate'}
            </p>
            <h3
              className={`font-display font-bold uppercase tracking-wide text-balance ${
                is4x4 ? 'text-base sm:text-lg leading-tight' : 'text-2xl sm:text-3xl'
              }`}
              style={{ color: titleColor }}
            >
              {displayTitle}
            </h3>
          </div>

          <div
            className={`inline-block rounded-full font-semibold uppercase tracking-[0.1em] bg-[#1E2229]/5 text-[#4B5563] ${
              is4x4 ? 'px-3 py-0.5 text-[9px]' : 'px-5 py-1 text-[11px]'
            }`}
          >
            This certificate is proudly presented to
          </div>

          <div>
            <p
              className={`italic font-bold tracking-tight ${
                is4x4 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-4xl'
              }`}
              style={{
                fontFamily: 'Georgia, Times New Roman, serif',
                color: style === 'geometric-red-navy' ? '#C81E2B' : '#1E2229',
              }}
            >
              {recipientName}
            </p>
            <div className={`${is4x4 ? 'w-44 mt-1' : 'w-72 mt-2'} max-w-full h-px bg-[#1E2229]/30 mx-auto`} />
          </div>

          <p className={`${is4x4 ? 'text-[11px] leading-[16px]' : 'text-[14px] leading-[24px]'} max-w-xl mx-auto text-[#1E2229]`}>
            {bodyText}
          </p>

          {remarks && (
            <p className={`${is4x4 ? 'text-[10px]' : 'text-xs'} italic text-[#6B7078] max-w-md mx-auto`}>
              &ldquo;{remarks}&rdquo;
            </p>
          )}

          {/* Student / Staff Identification Strip */}
          {(admissionNo || className || academicYear) && (
            <div
              className={`inline-grid grid-cols-3 rounded-lg border border-[#E6E6E1] bg-white/85 text-left ${
                is4x4 ? 'gap-3 px-3 py-1.5 text-[10px]' : 'gap-6 px-6 py-2 text-xs'
              }`}
            >
              <div>
                <span className="block text-[9px] uppercase tracking-wider text-[#6B7078]">ID / Adm #</span>
                <strong className="font-semibold tabular-nums text-[#1E2229]">{admissionNo || '—'}</strong>
              </div>
              <div>
                <span className="block text-[9px] uppercase tracking-wider text-[#6B7078]">Class / Role</span>
                <strong className="font-semibold text-[#1E2229]">{className || '—'}</strong>
              </div>
              <div>
                <span className="block text-[9px] uppercase tracking-wider text-[#6B7078]">Session</span>
                <strong className="font-semibold tabular-nums text-[#1E2229]">{academicYear || '—'}</strong>
              </div>
            </div>
          )}
        </div>

        {/* Footer: Date + Award Seal + Principal Signature */}
        <div
          className={`border-t border-[#E6E6E1]/80 flex items-end justify-between gap-3 text-[#1E2229] ${
            is4x4 ? 'pt-2 text-[10px]' : 'pt-4 text-xs'
          }`}
        >
          <div>
            <p className="text-[#6B7078] uppercase tracking-wider text-[9px]">Date of Issue</p>
            <p className="font-semibold tabular-nums text-[#1E2229] mt-0.5">{issueDate}</p>
          </div>

          {style !== 'emerald-wave' && style !== 'cobalt-modern' ? (
            <AwardBadgeSvg
              primary={
                style === 'vintage-lace' || style === 'geometric-red-navy'
                  ? '#B91C1C'
                  : style === 'burgundy-arch'
                  ? '#1F2937'
                  : accent
              }
              secondary="#D4A23C"
              small={is4x4}
            />
          ) : (
            <div
              className={`${
                is4x4 ? 'w-11 h-11 text-[7px]' : 'w-16 h-16 text-[9px]'
              } rounded-full border-2 border-dashed flex flex-col items-center justify-center font-semibold uppercase tracking-wider text-center leading-tight`}
              style={{ borderColor: `${accent}77`, color: accent }}
            >
              <span>Official</span>
              <span>Campus</span>
              <span>Seal</span>
            </div>
          )}

          <div className="text-center">
            {principalSignatureImage ? (
              <img
                src={principalSignatureImage}
                alt="Principal Signature"
                className={`${is4x4 ? 'h-6' : 'h-9'} mx-auto object-contain mb-0.5`}
              />
            ) : (
              <p className={`font-display italic font-bold ${is4x4 ? 'text-xs' : 'text-sm'} text-[#1E2229]`}>
                {principalSignatureText}
              </p>
            )}
            <div className={`border-t border-[#1E2229] pt-1 ${is4x4 ? 'px-2 text-[9px]' : 'px-4'} mt-1 text-[#1E2229]`}>
              {principalName} &middot; Principal
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
