import JSZip from 'jszip';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import {
  SchoolBrandKitStub,
} from './socialHelperTypes';
import {
  SchoolDatabase,
  SchoolSettings,
  SocialBrandKit,
  SocialCategory,
  SocialDesignRecord,
  SocialFormatId,
  SocialPatternId,
} from '../types/school';
import { FORMAT_PRESETS, SOCIAL_GRADIENTS } from '../data/socialSeedData';

export type { SchoolBrandKitStub };

function parseGradientStops(bgGradient: string): [string, string] {
  const matches = bgGradient.match(/#[0-9A-Fa-f]{6}/g);
  if (matches && matches.length >= 2) return [matches[0], matches[1]];
  if (matches && matches.length === 1) return [matches[0], matches[0]];
  return ['#0F1F3D', '#1D4ED8'];
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 5
): string[] {
  if (!text) return [];
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawPattern(
  ctx: CanvasRenderingContext2D,
  pattern: SocialPatternId,
  w: number,
  h: number,
  accent: string,
  textColor: string
) {
  ctx.save();
  const isLightText = textColor.toUpperCase() === '#FFFFFF';
  ctx.strokeStyle = isLightText ? 'rgba(255,255,255,0.10)' : 'rgba(15,31,61,0.08)';
  ctx.fillStyle = isLightText ? 'rgba(255,255,255,0.07)' : 'rgba(15,31,61,0.06)';

  if (pattern === 'geometric-grid') {
    ctx.lineWidth = 1.5;
    const step = Math.round(Math.min(w, h) / 10);
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (pattern === 'arch-crescent') {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.88, h * 0.16, Math.min(w, h) * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.88, h * 0.16, Math.min(w, h) * 0.28, 0, Math.PI * 2);
    ctx.stroke();
  } else if (pattern === 'campus-waves') {
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.bezierCurveTo(w * 0.3, h * 0.68, w * 0.7, h * 0.9, w, h * 0.74);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'gold-frame' || pattern === 'scholar-border') {
    const pad = Math.round(Math.min(w, h) * 0.038);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = pattern === 'gold-frame' ? 6 : 3;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    if (pattern === 'scholar-border') {
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad + 10, pad + 10, w - (pad + 10) * 2, h - (pad + 10) * 2);
    }
  } else if (pattern === 'emerald-stripes') {
    ctx.lineWidth = 18;
    for (let i = -h; i < w + h; i += 88) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h * 0.4, h);
      ctx.stroke();
    }
  } else if (pattern === 'navy-dots') {
    const step = 48;
    for (let x = 24; x < w; x += step) {
      for (let y = 24; y < h; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export async function renderDesignToCanvas(
  design: SocialDesignRecord,
  settings: SchoolSettings,
  brandKit: SocialBrandKit,
  slideIndex?: number
): Promise<HTMLCanvasElement> {
  const preset = FORMAT_PRESETS.find((p) => p.id === design.format) || FORMAT_PRESETS[0];
  const width = preset.width;
  const height = preset.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const activeSlide =
    typeof slideIndex === 'number' && design.slides && design.slides[slideIndex]
      ? design.slides[slideIndex]
      : null;

  const bgGradientStr = activeSlide?.bgGradient || design.bgGradient;
  const accentColor = activeSlide?.accentColor || design.accentColor;
  const textColor = activeSlide?.textColor || design.textColor;
  const headline = activeSlide?.title || design.headline;
  const subheadline = activeSlide?.subtitle || design.subheadline;
  const bodyText = activeSlide?.body || design.bodyText;
  const urduHeadline = activeSlide?.urduTitle || design.urduHeadline;
  const urduBody = activeSlide?.urduBody || design.urduBody;

  // 1. Background gradient
  const [c1, c2] = parseGradientStops(bgGradientStr);
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. Optional background image with overlay
  if (design.bgImageUrl) {
    const bgImg = await loadImage(design.bgImageUrl);
    if (bgImg) {
      const scale = Math.max(width / bgImg.width, height / bgImg.height);
      const dw = bgImg.width * scale;
      const dh = bgImg.height * scale;
      ctx.drawImage(bgImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.fillStyle = `rgba(15, 31, 61, ${Math.min(0.88, Math.max(0.15, design.overlayOpacity))})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // 3. Pattern
  drawPattern(ctx, design.pattern, width, height, accentColor, textColor);

  const scaleFactor = Math.min(width, height) / 1080;
  const pad = Math.round(72 * scaleFactor);
  const isWide = width / height > 1.7;

  // 4. Optional Event Photo Collage
  if (design.photoUrls && design.photoUrls.length > 0 && !activeSlide) {
    const imgs = (await Promise.all(design.photoUrls.slice(0, 4).map(loadImage))).filter(
      (i): i is HTMLImageElement => Boolean(i)
    );
    if (imgs.length > 0) {
      const areaX = isWide ? width * 0.56 : pad;
      const areaY = isWide ? pad + 20 : height * 0.48;
      const areaW = isWide ? width * 0.39 : width - pad * 2;
      const areaH = isWide ? height - pad * 2 - 60 : height * 0.35;
      const cols = imgs.length === 1 ? 1 : 2;
      const rows = imgs.length <= 2 ? 1 : 2;
      const gap = 14 * scaleFactor;
      const cellW = (areaW - gap * (cols - 1)) / cols;
      const cellH = (areaH - gap * (rows - 1)) / rows;

      imgs.forEach((im, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = areaX + col * (cellW + gap);
        const cy = areaY + row * (cellH + gap);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(cx, cy, cellW, cellH, 16 * scaleFactor);
        ctx.clip();
        const sc = Math.max(cellW / im.width, cellH / im.height);
        ctx.drawImage(im, cx + (cellW - im.width * sc) / 2, cy + (cellH - im.height * sc) / 2, im.width * sc, im.height * sc);
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 3 * scaleFactor;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cellW, cellH, 16 * scaleFactor);
        ctx.stroke();
      });
    }
  } else if (design.photoUrl && !activeSlide) {
    const portrait = await loadImage(design.photoUrl);
    if (portrait) {
      const size = Math.round(250 * scaleFactor * (design.photoScale || 1));
      const px = width - pad - size + (design.photoOffsetX || 0) * scaleFactor * 2;
      const py = (isWide ? height * 0.5 - size / 2 : pad + 20) + (design.photoOffsetY || 0) * scaleFactor * 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px + size / 2, py + size / 2, size / 2, 0, Math.PI * 2);
      ctx.clip();
      const sc = Math.max(size / portrait.width, size / portrait.height);
      ctx.drawImage(
        portrait,
        px + (size - portrait.width * sc) / 2,
        py + (size - portrait.height * sc) / 2,
        portrait.width * sc,
        portrait.height * sc
      );
      ctx.restore();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 6 * scaleFactor;
      ctx.beginPath();
      ctx.arc(px + size / 2, py + size / 2, size / 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 5. School Logo & Name Header
  let topY = pad;
  if (design.includeLogo) {
    const logoImg = await loadImage(settings.logoUrl);
    const logoSize = Math.round(86 * scaleFactor * (design.logoScale || 1));
    const lx = pad + (design.logoOffsetX || 0) * scaleFactor * 2;
    const ly = pad + (design.logoOffsetY || 0) * scaleFactor * 2;

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(lx + logoSize / 2, ly + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
    ctx.fill();
    if (logoImg) {
      ctx.beginPath();
      ctx.arc(lx + logoSize / 2, ly + logoSize / 2, logoSize / 2 - 4, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImg, lx + 8, ly + 8, logoSize - 16, logoSize - 16);
    }
    ctx.restore();

    ctx.fillStyle = textColor;
    ctx.font = `700 ${Math.round(24 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(settings.schoolName, lx + logoSize + 18 * scaleFactor, ly + logoSize * 0.44);
    ctx.globalAlpha = 0.82;
    ctx.font = `500 ${Math.round(16 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(settings.tagline || 'Knowledge, Character & Service', lx + logoSize + 18 * scaleFactor, ly + logoSize * 0.74);
    ctx.globalAlpha = 1;

    topY = pad + logoSize + 44 * scaleFactor;
  }

  // 6. Badge Pill
  if (design.badgeText) {
    ctx.font = `700 ${Math.round(18 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
    const bw = ctx.measureText(design.badgeText.toUpperCase()).width + 38 * scaleFactor;
    const bh = 38 * scaleFactor;
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.roundRect(pad, topY, bw, bh, 19 * scaleFactor);
    ctx.fill();

    ctx.fillStyle = accentColor.toUpperCase() === '#FFFFFF' || accentColor.toUpperCase() === '#FDE68A' ? '#0F1F3D' : '#FFFFFF';
    ctx.fillText(design.badgeText.toUpperCase(), pad + 19 * scaleFactor, topY + 25 * scaleFactor);
    topY += bh + 28 * scaleFactor;
  }

  // 7. Headline, Subheadline, Body
  const textMaxW =
    design.photoUrls && design.photoUrls.length > 0 && isWide
      ? width * 0.48
      : design.photoUrl && !isWide
      ? width - pad * 2 - 260 * scaleFactor
      : width - pad * 2;

  const hPx = Math.round((design.headlineSize || 28) * 1.9 * scaleFactor);
  ctx.fillStyle = textColor;
  ctx.font = `800 ${hPx}px "Plus Jakarta Sans", sans-serif`;
  const hLines = wrapLines(ctx, headline, textMaxW, 3);
  hLines.forEach((line) => {
    ctx.fillText(line, pad, topY + hPx * 0.85);
    topY += hPx * 1.15;
  });

  if (subheadline) {
    topY += 8 * scaleFactor;
    const subPx = Math.round(25 * scaleFactor);
    ctx.fillStyle = accentColor;
    ctx.font = `700 ${subPx}px "Plus Jakarta Sans", sans-serif`;
    const subLines = wrapLines(ctx, subheadline, width - pad * 2, 2);
    subLines.forEach((line) => {
      ctx.fillText(line, pad, topY + subPx * 0.85);
      topY += subPx * 1.25;
    });
  }

  if (bodyText) {
    topY += 16 * scaleFactor;
    const bPx = Math.round((design.bodySize || 13) * 1.75 * scaleFactor);
    ctx.fillStyle = textColor;
    ctx.globalAlpha = 0.92;
    ctx.font = `500 ${bPx}px "Plus Jakarta Sans", sans-serif`;
    const bLines = wrapLines(ctx, bodyText, width - pad * 2 - (design.includeQr ? 160 * scaleFactor : 0), 4);
    bLines.forEach((line) => {
      ctx.fillText(line, pad, topY + bPx * 0.85);
      topY += bPx * 1.38;
    });
    ctx.globalAlpha = 1;
  }

  // 8. Bilingual Urdu Nastaliq block
  if ((design.language === 'Urdu' || design.language === 'Bilingual') && (urduHeadline || urduBody)) {
    topY += 22 * scaleFactor;
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = textColor;
    if (urduHeadline) {
      const uhPx = Math.round(34 * scaleFactor);
      ctx.font = `700 ${uhPx}px "Noto Nastaliq Urdu", serif`;
      ctx.fillText(urduHeadline, width - pad, topY + uhPx);
      topY += uhPx * 1.65;
    }
    if (urduBody) {
      const ubPx = Math.round(22 * scaleFactor);
      ctx.font = `400 ${ubPx}px "Noto Nastaliq Urdu", serif`;
      ctx.globalAlpha = 0.9;
      ctx.fillText(urduBody, width - pad, topY + ubPx);
    }
    ctx.restore();
  }

  // 9. QR Code Strip
  if (design.includeQr) {
    try {
      const qrSize = Math.round(118 * scaleFactor);
      const qrUrl = design.qrUrl || `https://${brandKit.website || 'almizancrescent.edu.pk'}`;
      const qrDataUrl = await QRCode.toDataURL(qrUrl, {
        width: qrSize,
        margin: 1,
        color: { dark: '#0F1F3D', light: '#FFFFFF' },
      });
      const qrImg = await loadImage(qrDataUrl);
      if (qrImg) {
        const qx = width - pad - qrSize;
        const qy = height - (design.includeContactStrip ? 96 * scaleFactor : pad) - qrSize - 16 * scaleFactor;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(qx - 8 * scaleFactor, qy - 8 * scaleFactor, qrSize + 16 * scaleFactor, qrSize + 16 * scaleFactor, 12 * scaleFactor);
        ctx.fill();
        ctx.drawImage(qrImg, qx, qy, qrSize, qrSize);
      }
    } catch {
      // ignore QR errors
    }
  }

  // 10. Contact Strip Footer
  if (design.includeContactStrip) {
    const stripH = Math.round(76 * scaleFactor);
    ctx.fillStyle = 'rgba(15, 31, 61, 0.85)';
    ctx.fillRect(0, height - stripH, width, stripH);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(18 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
    const contactLine = `${brandKit.phone || settings.phone}  ·  ${brandKit.website || settings.email}  ·  ${brandKit.address || settings.address}`;
    ctx.fillText(contactLine, pad, height - stripH * 0.36);
  }

  return canvas;
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadDesignPng(
  design: SocialDesignRecord,
  settings: SchoolSettings,
  brandKit: SocialBrandKit,
  slideIndex?: number
) {
  const canvas = await renderDesignToCanvas(design, settings, brandKit, slideIndex);
  await new Promise<void>((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        const suffix = typeof slideIndex === 'number' ? `_slide-${slideIndex + 1}` : '';
        triggerBlobDownload(blob, `${design.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}${suffix}.png`);
      }
      resolve();
    }, 'image/png');
  });
}

export async function downloadDesignJpg(
  design: SocialDesignRecord,
  settings: SchoolSettings,
  brandKit: SocialBrandKit,
  slideIndex?: number
) {
  const canvas = await renderDesignToCanvas(design, settings, brandKit, slideIndex);
  await new Promise<void>((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        const suffix = typeof slideIndex === 'number' ? `_slide-${slideIndex + 1}` : '';
        triggerBlobDownload(blob, `${design.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}${suffix}.jpg`);
      }
      resolve();
    }, 'image/jpeg', 0.94);
  });
}

export async function downloadDesignPdf(
  design: SocialDesignRecord,
  settings: SchoolSettings,
  brandKit: SocialBrandKit
) {
  const canvas = await renderDesignToCanvas(design, settings, brandKit);
  const imgData = canvas.toDataURL('image/png');
  const isLandscape = canvas.width > canvas.height;
  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'px',
    format: [canvas.width, canvas.height],
  });
  pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
  pdf.save(`${design.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`);
}

export async function downloadCarouselZip(
  design: SocialDesignRecord,
  settings: SchoolSettings,
  brandKit: SocialBrandKit
) {
  const slides = design.slides || [];
  if (slides.length === 0) return;
  const zip = new JSZip();
  for (let i = 0; i < slides.length; i++) {
    const canvas = await renderDesignToCanvas(design, settings, brandKit, i);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (blob) {
      zip.file(`slide-${String(i + 1).padStart(2, '0')}.png`, blob);
    }
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(zipBlob, `${design.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_carousel.zip`);
}

export interface PostCheckItem {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export function runPostPreFlightCheck(design: SocialDesignRecord, db: SchoolDatabase): PostCheckItem[] {
  const checks: PostCheckItem[] = [];

  checks.push({
    id: 'headline',
    label: 'Headline & Message Clarity',
    status: design.headline.trim().length >= 4 && design.bodyText.trim().length >= 10 ? 'pass' : 'warn',
    detail:
      design.headline.trim().length >= 4
        ? `Headline (${design.headline.trim().length} chars) and copy ready.`
        : 'Add a clearer headline and concise message before exporting.',
  });

  const phoneOk = Boolean(db.socialBrandKit?.phone || db.settings.phone);
  checks.push({
    id: 'branding',
    label: 'School Logo & Contact Details',
    status: design.includeLogo && phoneOk ? 'pass' : 'warn',
    detail: design.includeLogo
      ? 'School logo & contact details synced from School Settings.'
      : 'School logo toggle is off — enable logo for official branding.',
  });

  // Privacy check: verify every referenced student has parentConsent === true
  const referenced = (design.studentIds || [])
    .map((id) => db.students.find((s) => s.id === id))
    .filter(Boolean);
  const unconsented = referenced.filter((s) => !s?.parentConsent);
  checks.push({
    id: 'consent',
    label: 'Student Privacy & Parent Consent',
    status: unconsented.length === 0 ? 'pass' : 'fail',
    detail:
      unconsented.length === 0
        ? referenced.length > 0
          ? `All ${referenced.length} featured student(s) have verified parent consent.`
          : 'No unconsented student PII included on design.'
        : `Blocked: ${unconsented.map((s) => s?.fullName).join(', ')} lack parentConsent.`,
  });

  const rawMarksPattern = /\b\d{2,3}\s*\/\s*\d{2,3}\b/;
  checks.push({
    id: 'marks-privacy',
    label: 'Position Over Raw Marks',
    status: rawMarksPattern.test(`${design.headline} ${design.bodyText}`) ? 'warn' : 'pass',
    detail: rawMarksPattern.test(`${design.headline} ${design.bodyText}`)
      ? 'Detected raw score pattern (e.g. 92/100) — prefer class position/distinction.'
      : 'Uses distinction/position phrasing rather than raw student scores.',
  });

  checks.push({
    id: 'approval',
    label: 'Principal Approval Status',
    status: design.status === 'Approved' || design.status === 'Posted' ? 'pass' : 'warn',
    detail:
      design.status === 'Approved' || design.status === 'Posted'
        ? `Approved${design.approvedBy ? ` by ${design.approvedBy}` : ''}. Downloads unlocked.`
        : `Current status: ${design.status}. Principal approval required before download.`,
  });

  return checks;
}

export function generateSmartLocalVariations(
  prompt: string,
  options: {
    format: SocialFormatId;
    category: SocialCategory;
    language: 'English' | 'Urdu' | 'Bilingual';
    toneShift?: 'More formal' | 'More festive';
  },
  settings: SchoolSettings,
  brandKit: SocialBrandKit
): Array<{
  variationLabel: string;
  badgeText: string;
  headline: string;
  subheadline: string;
  bodyText: string;
  urduHeadline: string;
  urduBody: string;
  bgGradient: string;
  accentColor: string;
  textColor: string;
  pattern: SocialPatternId;
}> {
  const cleanTopic = prompt.trim() || `${options.category} Announcement`;
  const shortTitle = cleanTopic.split(/\s+/).slice(0, 5).join(' ');
  const formalPrefix = options.toneShift === 'More formal' ? 'Official Circular: ' : '';
  const festiveTag = options.toneShift === 'More festive' ? ' · Celebration' : '';

  return [
    {
      variationLabel: options.toneShift === 'More festive' ? 'Festive Royal Navy' : 'Formal Executive',
      badgeText: options.category.toUpperCase(),
      headline: `${formalPrefix}${shortTitle}${festiveTag}`,
      subheadline: `${settings.schoolName} · ${settings.academicSessionLabel}`,
      bodyText: `${cleanTopic}. Guided by ${brandKit.brandVoice.split('.')[0].toLowerCase()}. Contact ${settings.phone} for details.`,
      urduHeadline: 'اہم تعلیمی اعلان',
      urduBody: 'معیاری تعلیم، اخلاقی تربیت اور والدین کے اعتماد کا ضامن تعلیمی ادارہ۔',
      bgGradient: SOCIAL_GRADIENTS[0].bg,
      accentColor: SOCIAL_GRADIENTS[0].accent,
      textColor: SOCIAL_GRADIENTS[0].text,
      pattern: 'geometric-grid',
    },
    {
      variationLabel: 'Emerald Heritage',
      badgeText: 'CAMPUS UPDATE',
      headline: shortTitle,
      subheadline: settings.tagline || 'Knowledge, Character & Service',
      bodyText: `We warmly invite parents and students regarding: ${cleanTopic}. Reach us at ${brandKit.website || settings.email}.`,
      urduHeadline: 'کیمپس اپ ڈیٹ برائے والدین',
      urduBody: 'تمام والدین اور طلبہ کی بروقت رہنمائی و آگاہی کے لیے خصوصی پیغام۔',
      bgGradient: SOCIAL_GRADIENTS[1].bg,
      accentColor: SOCIAL_GRADIENTS[1].accent,
      textColor: SOCIAL_GRADIENTS[1].text,
      pattern: 'arch-crescent',
    },
    {
      variationLabel: 'Crisp Minimal Slate',
      badgeText: options.language === 'Urdu' ? 'اطلاع نامہ' : 'HIGHLIGHT',
      headline: `${shortTitle} — Notice`,
      subheadline: `Academic Session ${settings.academicSessionLabel}`,
      bodyText: `${cleanTopic}. Verified campus announcement from ${settings.schoolName}.`,
      urduHeadline: 'خصوصی تعلیمی پیغام',
      urduBody: 'ادارہ کی جانب سے تمام طلبہ و والدین کے لیے اہم اطلاع۔',
      bgGradient: SOCIAL_GRADIENTS[5].bg,
      accentColor: SOCIAL_GRADIENTS[5].accent,
      textColor: SOCIAL_GRADIENTS[5].text,
      pattern: 'scholar-border',
    },
  ];
}
