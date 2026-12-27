import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { FORMAT_PRESETS } from '../../data/socialSeedData';
import { SchoolSettings, SocialBrandKit, SocialDesignRecord, SocialPatternId } from '../../types/school';

function getPatternStyle(pattern: SocialPatternId, accent: string, textColor: string): React.CSSProperties {
  const line = textColor.toUpperCase() === '#FFFFFF' ? 'rgba(255,255,255,0.10)' : 'rgba(15,31,61,0.08)';
  switch (pattern) {
    case 'geometric-grid':
      return {
        backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
        backgroundSize: '28px 28px',
      };
    case 'navy-dots':
      return {
        backgroundImage: `radial-gradient(${line} 2px, transparent 2px)`,
        backgroundSize: '18px 18px',
      };
    case 'emerald-stripes':
      return {
        backgroundImage: `repeating-linear-gradient(125deg, transparent, transparent 18px, ${line} 18px, ${line} 24px)`,
      };
    case 'gold-frame':
      return {
        boxShadow: `inset 0 0 0 12px transparent, inset 0 0 0 15px ${accent}99`,
      };
    case 'scholar-border':
      return {
        boxShadow: `inset 0 0 0 10px transparent, inset 0 0 0 12px ${accent}AA, inset 0 0 0 16px transparent, inset 0 0 0 17px ${accent}66`,
      };
    default:
      return {};
  }
}

export const SocialPosterPreview: React.FC<{
  design: SocialDesignRecord;
  settings: SchoolSettings;
  brandKit: SocialBrandKit;
  slideIndex?: number;
  compact?: boolean;
}> = ({ design, settings, brandKit, slideIndex, compact }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const preset = FORMAT_PRESETS.find((p) => p.id === design.format) || FORMAT_PRESETS[0];

  const activeSlide =
    typeof slideIndex === 'number' && design.slides && design.slides[slideIndex]
      ? design.slides[slideIndex]
      : null;

  const bgGradient = activeSlide?.bgGradient || design.bgGradient;
  const accentColor = activeSlide?.accentColor || design.accentColor;
  const textColor = activeSlide?.textColor || design.textColor;
  const headline = activeSlide?.title || design.headline;
  const subheadline = activeSlide?.subtitle || design.subheadline;
  const bodyText = activeSlide?.body || design.bodyText;
  const urduHeadline = activeSlide?.urduTitle || design.urduHeadline;
  const urduBody = activeSlide?.urduBody || design.urduBody;

  useEffect(() => {
    let active = true;
    if (!design.includeQr || compact) {
      setQrDataUrl('');
      return;
    }
    const url = design.qrUrl || `https://${brandKit.website || 'almizancrescent.edu.pk'}`;
    QRCode.toDataURL(url, { width: 140, margin: 1, color: { dark: '#0F1F3D', light: '#FFFFFF' } })
      .then((res) => {
        if (active) setQrDataUrl(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [design.includeQr, design.qrUrl, brandKit.website, compact]);

  const isWide = preset.width / preset.height > 1.75;
  const isStory = preset.height > preset.width * 1.4;

  return (
    <div
      className="relative w-full overflow-hidden rounded-[12px] border border-[#CBD5E1] shadow-sm select-none flex flex-col justify-between"
      style={{
        aspectRatio: compact ? '4 / 3' : preset.aspectCss,
        maxHeight: compact ? undefined : isStory ? '540px' : '480px',
        background: bgGradient,
        color: textColor,
      }}
    >
      {/* Background image layer */}
      {design.bgImageUrl && (
        <>
          <img
            src={design.bgImageUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{ backgroundColor: `rgba(15, 31, 61, ${design.overlayOpacity})` }}
          />
        </>
      )}

      {/* Pattern Overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={getPatternStyle(design.pattern, accentColor, textColor)}
      />

      {design.pattern === 'arch-crescent' && (
        <div
          className="absolute -top-10 -right-10 w-36 h-36 rounded-full border-2 pointer-events-none opacity-25"
          style={{ borderColor: accentColor }}
        />
      )}

      {/* Main Content */}
      <div className={`relative z-10 flex-1 flex flex-col justify-between ${compact ? 'p-3.5' : isWide ? 'p-5' : 'p-6 sm:p-7'}`}>
        {/* Top Row: School Logo + Portrait */}
        <div className="flex items-start justify-between gap-3">
          {design.includeLogo ? (
            <div
              className="flex items-center gap-2.5 min-w-0 transition-transform"
              style={{
                transform: compact
                  ? undefined
                  : `translate(${design.logoOffsetX}px, ${design.logoOffsetY}px) scale(${design.logoScale})`,
                transformOrigin: 'top left',
              }}
            >
              <img
                src={settings.logoUrl}
                alt={settings.schoolName}
                className={`${compact ? 'w-7 h-7' : 'w-10 h-10'} rounded-full bg-white p-0.5 object-contain shrink-0 border border-white/60`}
                referrerPolicy="no-referrer"
              />
              <div className="min-w-0">
                <p className={`${compact ? 'text-[10px]' : 'text-xs'} font-bold leading-tight truncate`}>
                  {settings.schoolName}
                </p>
                {!compact && (
                  <p className="text-[10px] opacity-80 truncate">
                    {settings.tagline}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div />
          )}

          {design.photoUrl && !activeSlide && !compact && (
            <div
              className="shrink-0 rounded-full overflow-hidden border-2 shadow-md transition-transform"
              style={{
                width: isWide ? '64px' : '78px',
                height: isWide ? '64px' : '78px',
                borderColor: accentColor,
                transform: `translate(${design.photoOffsetX}px, ${design.photoOffsetY}px) scale(${design.photoScale})`,
              }}
            >
              <img src={design.photoUrl} alt="Featured portrait" className="w-full h-full object-cover" />
            </div>
          )}
        </div>

        {/* Center Typography + Collage */}
        <div className={`my-auto ${isWide && design.photoUrls?.length ? 'grid grid-cols-12 gap-4 items-center' : 'space-y-2'}`}>
          <div className={isWide && design.photoUrls?.length ? 'col-span-7 space-y-1.5' : 'space-y-1.5'}>
            {design.badgeText && (
              <span
                className={`inline-block rounded-full font-bold uppercase tracking-wider ${compact ? 'px-2 py-0.5 text-[8px]' : 'px-2.5 py-1 text-[10px]'}`}
                style={{
                  backgroundColor: accentColor,
                  color:
                    accentColor.toUpperCase() === '#FFFFFF' || accentColor.toUpperCase() === '#FDE68A'
                      ? '#0F1F3D'
                      : '#FFFFFF',
                }}
              >
                {design.badgeText}
              </span>
            )}

            <h3
              className="font-bold leading-tight break-words"
              style={{
                fontSize: compact ? '14px' : `${Math.min(34, Math.max(18, design.headlineSize))}px`,
              }}
            >
              {headline}
            </h3>

            {subheadline && (
              <p
                className={`${compact ? 'text-[10px]' : 'text-xs sm:text-sm'} font-semibold`}
                style={{ color: accentColor }}
              >
                {subheadline}
              </p>
            )}

            {!compact && bodyText && (
              <p
                className="opacity-90 leading-relaxed"
                style={{ fontSize: `${Math.min(18, Math.max(11, design.bodySize))}px` }}
              >
                {bodyText}
              </p>
            )}

            {!compact &&
              (design.language === 'Urdu' || design.language === 'Bilingual') &&
              (urduHeadline || urduBody) && (
                <div className="pt-1.5 border-t border-white/15 font-urdu text-right" dir="rtl">
                  {urduHeadline && <p className="text-base font-bold leading-relaxed">{urduHeadline}</p>}
                  {urduBody && <p className="text-xs opacity-90 leading-loose">{urduBody}</p>}
                </div>
              )}
          </div>

          {/* Collage Photo Grid */}
          {!compact && design.photoUrls && design.photoUrls.length > 0 && !activeSlide && (
            <div
              className={`${isWide ? 'col-span-5' : 'pt-2'} grid gap-1.5 ${
                design.photoUrls.length === 1
                  ? 'grid-cols-1'
                  : design.collageLayout === '3-grid' && design.photoUrls.length >= 3
                  ? 'grid-cols-3'
                  : 'grid-cols-2'
              }`}
            >
              {design.photoUrls.slice(0, 4).map((src, i) => (
                <div
                  key={i}
                  className={`rounded-[8px] overflow-hidden border border-white/40 bg-black/15 ${
                    design.collageLayout === 'hero-top' && i === 0 ? 'col-span-2 h-24' : 'h-20'
                  }`}
                >
                  <img src={src} alt={`Collage ${i + 1}`} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bottom QR Badge */}
        {qrDataUrl && !compact && (
          <div className="flex justify-end pt-1">
            <div className="bg-white p-1 rounded-[8px] shadow-sm">
              <img src={qrDataUrl} alt="QR Code" className="w-12 h-12" />
            </div>
          </div>
        )}
      </div>

      {/* Contact Strip */}
      {design.includeContactStrip && !compact && (
        <div className="relative z-10 px-5 py-2 bg-[#0F1F3D]/85 text-white text-[10px] sm:text-[11px] font-medium flex flex-wrap items-center justify-between gap-2">
          <span>{brandKit.phone || settings.phone}</span>
          <span className="truncate">{brandKit.website || settings.email}</span>
          <span className="hidden sm:inline truncate">{brandKit.address || settings.address}</span>
        </div>
      )}
    </div>
  );
};
