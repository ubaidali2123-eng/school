import { jsPDF } from 'jspdf';
import {
  CertificateTemplate,
  FeeRecord,
  PayrollRunRow,
  StaffSalarySetup,
  SchoolClass,
  SchoolSettings,
  Student,
  Teacher,
} from '../types/school';
import { computeGradeAndGPA, formatPKR, todayISO } from './formatters';

function safeFileName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'document';
}

async function loadImageAsDataUrl(src?: string): Promise<string | null> {
  if (!src || !src.trim()) return null;
  if (src.startsWith('data:image/')) return src;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 1500);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 200;
        canvas.height = img.naturalHeight || 200;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

async function svgToPngDataUrl(
  svgEl: SVGSVGElement | null | undefined,
  widthPx: number,
  heightPx: number
): Promise<string | null> {
  if (!svgEl) return null;
  try {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(widthPx));
    clone.setAttribute('height', String(heightPx));

    const serializer = new XMLSerializer();
    const svgText = serializer.serializeToString(clone);
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    return await new Promise((resolve) => {
      const img = new Image();
      const timer = window.setTimeout(() => {
        URL.revokeObjectURL(url);
        resolve(null);
      }, 1800);

      img.onload = () => {
        window.clearTimeout(timer);
        try {
          const canvas = document.createElement('canvas');
          canvas.width = widthPx;
          canvas.height = heightPx;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            return resolve(null);
          }
          ctx.drawImage(img, 0, 0, widthPx, heightPx);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/png'));
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  } catch {
    return null;
  }
}

async function drawSchoolHeader(
  doc: jsPDF,
  school: SchoolSettings,
  docTitle: string,
  subtitle?: string,
  margin = 14
): Promise<number> {
  const pageW = doc.internal.pageSize.getWidth();
  const logoData = await loadImageAsDataUrl(school.logoUrl);

  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', margin, 11, 14, 14);
    } catch {
      // Fallback safely if image codec unsupported
    }
  }

  const textX = logoData ? margin + 18 : margin;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(30, 34, 41);
  doc.text(school.schoolName, textX, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(107, 112, 120);
  doc.text(`${school.address}  ·  ${school.phone}  ·  Reg: ${school.registrationNumber}`, textX, 21);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(46, 139, 104);
  doc.text(docTitle, pageW - margin, 16, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(107, 112, 120);
  doc.text(`Generated: ${todayISO()}`, pageW - margin, 21, { align: 'right' });

  doc.setDrawColor(217, 217, 211);
  doc.setLineWidth(0.4);
  doc.line(margin, 28, pageW - margin, 28);

  let y = 35;
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(88, 93, 102);
    const wrapped = doc.splitTextToSize(subtitle, pageW - margin * 2);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 4.5 + 3;
  }
  return y;
}

function addPageFooters(doc: jsPDF, schoolName: string, margin = 14) {
  const total = doc.getNumberOfPages();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(230, 230, 225);
    doc.setLineWidth(0.3);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(107, 112, 120);
    doc.text(`${schoolName} · Official Campus Document`, margin, pageH - 7);
    doc.text(`Page ${i} of ${total}`, pageW - margin, pageH - 7, { align: 'right' });
  }
}

export interface TablePDFOptions {
  filename: string;
  school: SchoolSettings;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number)[][];
  orientation?: 'portrait' | 'landscape';
  summaryItems?: { label: string; value: string }[];
}

export async function exportTablePDF({
  filename,
  school,
  title,
  subtitle,
  headers,
  rows,
  orientation = 'portrait',
  summaryItems,
}: TablePDFOptions): Promise<void> {
  const doc = new jsPDF({
    orientation: headers.length > 7 && orientation === 'portrait' ? 'landscape' : orientation,
    unit: 'mm',
    format: 'a4',
  });
  const margin = 14;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const usableW = pageW - margin * 2;

  let y = await drawSchoolHeader(doc, school, title, subtitle, margin);

  if (summaryItems && summaryItems.length > 0) {
    const boxW = usableW / Math.min(4, summaryItems.length);
    summaryItems.slice(0, 4).forEach((item, idx) => {
      const bx = margin + idx * boxW;
      doc.setFillColor(249, 249, 247);
      doc.setDrawColor(230, 230, 225);
      doc.roundedRect(bx, y - 3, boxW - 2, 13, 2, 2, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(107, 112, 120);
      doc.text(item.label, bx + 3, y + 1.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(30, 34, 41);
      doc.text(String(item.value), bx + 3, y + 7);
    });
    y += 16;
  }

  const colCount = Math.max(1, headers.length);
  const colW = usableW / colCount;

  const drawTableHeader = (currY: number) => {
    doc.setFillColor(32, 36, 43);
    doc.rect(margin, currY, usableW, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    headers.forEach((h, idx) => {
      const txt = doc.splitTextToSize(String(h), colW - 3)[0] || '';
      doc.text(txt, margin + idx * colW + 2, currY + 5.3);
    });
    return currY + 8;
  };

  y = drawTableHeader(y);

  if (rows.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(107, 112, 120);
    doc.text('No records available for the selected filters.', margin, y + 8);
  } else {
    rows.forEach((row, rIdx) => {
      const cellLines = headers.map((_, cIdx) =>
        doc.splitTextToSize(String(row[cIdx] ?? '—'), colW - 3)
      );
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      const rowH = Math.max(7.2, maxLines * 3.8 + 3);

      if (y + rowH > pageH - 18) {
        doc.addPage();
        y = 14;
        y = drawTableHeader(y);
      }

      if (rIdx % 2 === 1) {
        doc.setFillColor(249, 249, 247);
        doc.rect(margin, y, usableW, rowH, 'F');
      }
      doc.setDrawColor(230, 230, 225);
      doc.setLineWidth(0.2);
      doc.line(margin, y + rowH, pageW - margin, y + rowH);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(30, 34, 41);
      cellLines.forEach((lines, cIdx) => {
        doc.text(lines, margin + cIdx * colW + 2, y + 4.6);
      });
      y += rowH;
    });
  }

  addPageFooters(doc, school.schoolName, margin);
  doc.save(`${safeFileName(filename)}.pdf`);
}

export interface CertificatePDFOptions {
  school: SchoolSettings;
  template: CertificateTemplate;
  sizeOverride?: CertificateTemplate['layout'];
  recipientName: string;
  bodyText: string;
  remarks?: string;
  serialNo: string;
  admissionNo?: string;
  className?: string;
  academicYear?: string;
  issueDate?: string;
  containerEl?: HTMLElement | null;
}

export async function exportCertificatePDF({
  school,
  template,
  sizeOverride,
  recipientName,
  bodyText,
  remarks,
  serialNo,
  admissionNo,
  className,
  academicYear,
  issueDate,
  containerEl,
}: CertificatePDFOptions): Promise<void> {
  const effectiveLayout = sizeOverride || template.layout;
  const is4x4 = effectiveLayout === '4x4 Square';
  const isLandscape = effectiveLayout === 'A4 Landscape';

  const doc = is4x4
    ? new jsPDF({ orientation: 'portrait', unit: 'in', format: [4, 4] })
    : new jsPDF({ orientation: isLandscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const style = template.designStyle || 'classic-crest';

  const bgSvg = containerEl?.querySelector('svg[data-cert-bg="true"]') as SVGSVGElement | null;
  const sealSvg = containerEl?.querySelector('svg[data-cert-seal="true"]') as SVGSVGElement | null;

  const bgW = is4x4 ? 1200 : isLandscape ? 1600 : 1130;
  const bgH = is4x4 ? 1200 : isLandscape ? 1130 : 1600;
  const [bgPng, sealPng, logoPng, sigPng] = await Promise.all([
    svgToPngDataUrl(bgSvg, bgW, bgH),
    svgToPngDataUrl(sealSvg, 220, 260),
    loadImageAsDataUrl(school.logoUrl),
    loadImageAsDataUrl(school.principalSignatureImage),
  ]);

  if (bgPng) {
    doc.addImage(bgPng, 'PNG', 0, 0, pageW, pageH);
  } else {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageW, pageH, 'F');
    doc.setDrawColor(19, 41, 75);
    doc.setLineWidth(is4x4 ? 0.04 : 1.5);
    const pad = is4x4 ? 0.14 : 8;
    doc.rect(pad, pad, pageW - pad * 2, pageH - pad * 2);
  }

  const isTopDarkNavy =
    style === 'navy-gold-wave' || style === 'teal-copper-horizon' || style === 'midnight-starlight';
  const isLeftRibbon = style === 'navy-gold-wave' || style === 'charcoal-crimson';
  const isDoubleSide = style === 'imperial-maroon-gold';

  const shortTitle = template.name.split('—')[0].trim().toUpperCase();
  const displayTitle = shortTitle.includes('CERTIFICATE') ? shortTitle : template.name.toUpperCase();

  if (is4x4) {
    // Precise 4" x 4" square certificate typography & placement (unit: inches)
    const padL = isLeftRibbon ? 0.56 : isDoubleSide ? 0.44 : 0.34;
    const padR = isDoubleSide ? 0.44 : 0.34;
    const centerX = (padL + (pageW - padR)) / 2;
    const contentW = pageW - padL - padR;

    // Header: Crest + School Name + Serial
    if (logoPng) {
      try {
        doc.addImage(logoPng, 'PNG', padL, 0.28, 0.36, 0.36);
      } catch {
        // ignore
      }
    }
    const hdrTextX = logoPng ? padL + 0.42 : padL;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(isTopDarkNavy ? 255 : 30, isTopDarkNavy ? 255 : 34, isTopDarkNavy ? 255 : 41);
    doc.text(school.schoolName.slice(0, 32), hdrTextX, 0.41);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(isTopDarkNavy ? 226 : 107, isTopDarkNavy ? 232 : 112, isTopDarkNavy ? 240 : 120);
    doc.text(`Reg: ${school.registrationNumber}`, hdrTextX, 0.52);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.6);
    doc.setTextColor(isTopDarkNavy ? 242 : 107, isTopDarkNavy ? 210 : 112, isTopDarkNavy ? 122 : 120);
    doc.text(serialNo, pageW - padR, 0.43, { align: 'right' });

    // Citation Block
    let y = isTopDarkNavy ? 1.18 : 1.05;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(19, 41, 75);
    doc.text((template.subtitle || 'OFFICIAL INSTITUTIONAL CERTIFICATE').toUpperCase(), centerX, y, {
      align: 'center',
      maxWidth: contentW,
    });

    y += 0.22;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(19, 41, 75);
    const titleLines = doc.splitTextToSize(displayTitle, contentW);
    doc.text(titleLines.slice(0, 2), centerX, y, { align: 'center' });
    y += Math.min(2, titleLines.length) * 0.17 + 0.08;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.8);
    doc.setTextColor(75, 85, 99);
    doc.text('THIS CERTIFICATE IS PROUDLY PRESENTED TO', centerX, y, { align: 'center' });

    y += 0.27;
    doc.setFont('times', 'bolditalic');
    doc.setFontSize(15);
    doc.setTextColor(30, 34, 41);
    doc.text(recipientName, centerX, y, { align: 'center', maxWidth: contentW });

    doc.setDrawColor(180, 180, 174);
    doc.setLineWidth(0.01);
    doc.line(centerX - 0.95, y + 0.06, centerX + 0.95, y + 0.06);

    y += 0.22;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(30, 34, 41);
    const bodyLines = doc.splitTextToSize(bodyText, contentW - 0.12);
    doc.text(bodyLines.slice(0, 4), centerX, y, { align: 'center' });
    y += Math.min(4, bodyLines.length) * 0.11 + 0.08;

    if (remarks) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(5.8);
      doc.setTextColor(107, 112, 120);
      const remLines = doc.splitTextToSize(`"${remarks}"`, contentW - 0.2);
      doc.text(remLines.slice(0, 2), centerX, y, { align: 'center' });
    }

    // Mini info bar
    if (admissionNo || className || academicYear) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.6);
      doc.setTextColor(88, 93, 102);
      doc.text(
        `ID: ${admissionNo || '—'}  ·  ${className || '—'}  ·  Session: ${academicYear || '—'}`,
        centerX,
        3.08,
        { align: 'center' }
      );
    }

    // Footer: Date, Seal, Signature
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.2);
    doc.setTextColor(107, 112, 120);
    doc.text('DATE OF ISSUE', padL, 3.45);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(30, 34, 41);
    doc.text(issueDate || todayISO(), padL, 3.58);

    if (sealPng) {
      try {
        doc.addImage(sealPng, 'PNG', centerX - 0.22, 3.16, 0.44, 0.52);
      } catch {
        // ignore
      }
    }

    const sigRightX = pageW - padR;
    if (sigPng) {
      try {
        doc.addImage(sigPng, 'PNG', sigRightX - 0.65, 3.18, 0.55, 0.22);
      } catch {
        // ignore
      }
    } else {
      doc.setFont('times', 'bolditalic');
      doc.setFontSize(7.5);
      doc.text(school.principalSignatureText || school.principalName, sigRightX - 0.36, 3.39, {
        align: 'center',
      });
    }
    doc.setDrawColor(30, 34, 41);
    doc.setLineWidth(0.01);
    doc.line(sigRightX - 0.85, 3.46, sigRightX, 3.46);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(30, 34, 41);
    doc.text(`${school.principalName} · Principal`, sigRightX - 0.42, 3.57, { align: 'center' });

    doc.save(`${safeFileName(`${recipientName}_${serialNo}_4x4`)}.pdf`);
    return;
  }

  // A4 Landscape or Portrait coordinates (unit: mm)
  const padL = isLeftRibbon ? 40 : isDoubleSide ? 28 : 20;
  const padR = isDoubleSide ? 28 : 20;
  const centerX = (padL + (pageW - padR)) / 2;
  const contentW = pageW - padL - padR;

  if (logoPng) {
    try {
      doc.addImage(logoPng, 'PNG', padL, 14, 16, 16);
    } catch {
      // ignore
    }
  }

  const hdrX = logoPng ? padL + 20 : padL;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(isTopDarkNavy ? 255 : 30, isTopDarkNavy ? 255 : 34, isTopDarkNavy ? 255 : 41);
  doc.text(school.schoolName, hdrX, 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(isTopDarkNavy ? 226 : 107, isTopDarkNavy ? 232 : 112, isTopDarkNavy ? 240 : 120);
  doc.text(school.tagline, hdrX, 25);
  doc.text(`${school.address} · Reg: ${school.registrationNumber}`, hdrX, 29.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(isTopDarkNavy ? 242 : 107, isTopDarkNavy ? 210 : 112, isTopDarkNavy ? 122 : 120);
  doc.text('SERIAL NO.', pageW - padR, 19, { align: 'right' });
  doc.setFontSize(10);
  doc.setTextColor(isTopDarkNavy ? 255 : 30, isTopDarkNavy ? 255 : 34, isTopDarkNavy ? 255 : 41);
  doc.text(serialNo, pageW - padR, 24.5, { align: 'right' });

  let y = isLandscape ? (isTopDarkNavy ? 68 : 56) : (isTopDarkNavy ? 82 : 70);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(19, 41, 75);
  doc.text((template.subtitle || 'OFFICIAL INSTITUTIONAL CERTIFICATE').toUpperCase(), centerX, y, {
    align: 'center',
    maxWidth: contentW,
  });

  y += 11;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isLandscape ? 22 : 20);
  doc.setTextColor(19, 41, 75);
  const titleLines = doc.splitTextToSize(displayTitle, contentW);
  doc.text(titleLines, centerX, y, { align: 'center' });
  y += titleLines.length * 8.5 + 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  doc.text('THIS CERTIFICATE IS PROUDLY PRESENTED TO', centerX, y, { align: 'center' });

  y += 14;
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(28);
  doc.setTextColor(30, 34, 41);
  doc.text(recipientName, centerX, y, { align: 'center', maxWidth: contentW });

  doc.setDrawColor(180, 180, 174);
  doc.setLineWidth(0.4);
  doc.line(centerX - 48, y + 3.5, centerX + 48, y + 3.5);

  y += 13;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(30, 34, 41);
  const bodyLines = doc.splitTextToSize(bodyText, contentW - 24);
  doc.text(bodyLines, centerX, y, { align: 'center' });
  y += bodyLines.length * 5.8 + 5;

  if (remarks) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(107, 112, 120);
    const remLines = doc.splitTextToSize(`"${remarks}"`, contentW - 36);
    doc.text(remLines, centerX, y, { align: 'center' });
    y += remLines.length * 4.8 + 6;
  }

  if (admissionNo || className || academicYear) {
    const stripW = Math.min(contentW - 10, 150);
    const stripX = centerX - stripW / 2;
    const stripY = Math.min(y + 2, pageH - 54);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(230, 230, 225);
    doc.roundedRect(stripX, stripY, stripW, 13, 2, 2, 'FD');

    const cW = stripW / 3;
    const cols = [
      { label: 'ADMISSION / ID', val: admissionNo || '—' },
      { label: 'CLASS / ROLE', val: className || '—' },
      { label: 'ACADEMIC YEAR', val: academicYear || '—' },
    ];
    cols.forEach((c, idx) => {
      const cx = stripX + idx * cW + 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(107, 112, 120);
      doc.text(c.label, cx, stripY + 4.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 34, 41);
      doc.text(c.val, cx, stripY + 10);
    });
  }

  const footerY = pageH - 22;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(107, 112, 120);
  doc.text('DATE OF ISSUE', padL, footerY - 5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 34, 41);
  doc.text(issueDate || todayISO(), padL, footerY + 0.5);

  if (sealPng) {
    try {
      doc.addImage(sealPng, 'PNG', centerX - 10, footerY - 16, 20, 24);
    } catch {
      // ignore
    }
  }

  const sigRightX = pageW - padR;
  if (sigPng) {
    try {
      doc.addImage(sigPng, 'PNG', sigRightX - 38, footerY - 14, 28, 10);
    } catch {
      // ignore
    }
  } else {
    doc.setFont('times', 'bolditalic');
    doc.setFontSize(11);
    doc.text(school.principalSignatureText || school.principalName, sigRightX - 24, footerY - 4, {
      align: 'center',
    });
  }
  doc.setDrawColor(30, 34, 41);
  doc.setLineWidth(0.35);
  doc.line(sigRightX - 50, footerY - 1.5, sigRightX, footerY - 1.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`${school.principalName} · Principal`, sigRightX - 25, footerY + 3, { align: 'center' });

  doc.save(`${safeFileName(`${recipientName}_${serialNo}`)}.pdf`);
}

export async function exportFeeVoucherPDF({
  school,
  voucherNo,
  studentName,
  classLabel,
  period,
  dueDate,
  tuition,
  labExam,
  transport,
  discount,
  totalPayable,
  status,
}: {
  school: SchoolSettings;
  voucherNo: string;
  studentName: string;
  classLabel: string;
  period: string;
  dueDate: string;
  tuition: number;
  labExam: number;
  transport: number;
  discount: number;
  totalPayable: number;
  status?: string;
}): Promise<void> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const logoPng = await loadImageAsDataUrl(school.logoUrl);
  const copies = ['Bank Copy', 'School Copy', 'Student Copy'];
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 10;
  const gap = 6;
  const cardW = (pageW - margin * 2 - gap * 2) / 3;

  copies.forEach((copyName, idx) => {
    const x = margin + idx * (cardW + gap);
    const y = 14;
    const cardH = 180;

    if (idx > 0) {
      doc.setDrawColor(180, 180, 174);
      doc.setLineDashPattern([2, 2], 0);
      doc.line(x - gap / 2, y, x - gap / 2, y + cardH);
      doc.setLineDashPattern([], 0);
    }

    doc.setDrawColor(200, 200, 195);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, cardW, cardH, 3, 3);

    if (logoPng) {
      try {
        doc.addImage(logoPng, 'PNG', x + 5, y + 5, 11, 11);
      } catch {
        // ignore
      }
    }

    const headX = logoPng ? x + 18 : x + 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 34, 41);
    doc.text(school.schoolName, headX, y + 9.5, { maxWidth: cardW - 24 });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(46, 139, 104);
    doc.text(copyName.toUpperCase(), headX, y + 14.5);

    doc.setDrawColor(220, 220, 215);
    doc.line(x + 5, y + 20, x + cardW - 5, y + 20);

    let cy = y + 27;
    const details = [
      ['Challan #', voucherNo],
      ['Student', studentName],
      ['Class / Sec', classLabel],
      ['Billing Period', period],
      ['Due Date', dueDate],
      ...(status ? [['Status', status]] : []),
    ];
    details.forEach(([k, v]) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(107, 112, 120);
      doc.text(`${k}:`, x + 6, cy);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 34, 41);
      doc.text(String(v), x + cardW - 6, cy, { align: 'right' });
      cy += 6.5;
    });

    cy += 4;
    doc.setFillColor(243, 243, 240);
    doc.rect(x + 5, cy, cardW - 10, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('Fee Head', x + 7, cy + 4.8);
    doc.text('Amount', x + cardW - 7, cy + 4.8, { align: 'right' });
    cy += 11;

    const feeHeads: [string, string][] = [
      ['Tuition Fee', formatPKR(tuition)],
      ['Lab / Exam Fee', formatPKR(labExam)],
      ['Transport Fee', formatPKR(transport)],
      ...(discount > 0 ? [['Sibling Concession', `-${formatPKR(discount)}`] as [string, string]] : []),
    ];
    feeHeads.forEach(([head, amt]) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(30, 34, 41);
      doc.text(head, x + 7, cy);
      doc.text(amt, x + cardW - 7, cy, { align: 'right' });
      cy += 7;
    });

    cy += 4;
    doc.setDrawColor(30, 34, 41);
    doc.setLineWidth(0.4);
    doc.line(x + 5, cy, x + cardW - 5, cy);
    cy += 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Total Payable', x + 7, cy);
    doc.setTextColor(46, 139, 104);
    doc.text(formatPKR(totalPayable), x + cardW - 7, cy, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(107, 112, 120);
    const note = doc.splitTextToSize(
      `Payable at any HBL / Meezan branch or JazzCash / Easypaisa. Helpline: ${school.phone}`,
      cardW - 12
    );
    doc.text(note, x + 6, y + cardH - 18);

    doc.setDrawColor(180, 180, 174);
    doc.line(x + 6, y + cardH - 8, x + 36, y + cardH - 8);
    doc.line(x + cardW - 36, y + cardH - 8, x + cardW - 6, y + cardH - 8);
    doc.setFontSize(7);
    doc.text('Cashier / Stamp', x + 21, y + cardH - 4, { align: 'center' });
    doc.text('Depositor Sig.', x + cardW - 21, y + cardH - 4, { align: 'center' });
  });

  doc.save(`${safeFileName(`challan_${voucherNo}_${studentName}`)}.pdf`);
}

export async function exportFeeReceiptPDF({
  school,
  receipt,
  studentName,
  classLabel,
}: {
  school: SchoolSettings;
  receipt: FeeRecord;
  studentName: string;
  classLabel: string;
}): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 16;
  const pageW = doc.internal.pageSize.getWidth();
  let y = await drawSchoolHeader(
    doc,
    school,
    'OFFICIAL FEE RECEIPT',
    `Voucher: ${receipt.voucherNo} · Paid on ${receipt.paidDate || todayISO()} via ${receipt.paymentMethod || 'Cash'}`,
    margin
  );

  doc.setFillColor(249, 249, 247);
  doc.setDrawColor(217, 217, 211);
  doc.roundedRect(margin, y, pageW - margin * 2, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 34, 41);
  doc.text(`Student: ${studentName}`, margin + 5, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Class / Section: ${classLabel}   ·   Billing Period: ${receipt.period}`, margin + 5, y + 15);
  doc.text(`Payment Method: ${receipt.paymentMethod || 'Cash'}   ·   Status: ${receipt.status}`, margin + 5, y + 21);

  y += 36;
  const items: [string, string][] = [
    ['Tuition Fee', formatPKR(receipt.tuition)],
    ['Lab / Exam Fee', formatPKR(receipt.labExam)],
    ['Transport Fee', formatPKR(receipt.transport)],
    ['Other Charges', formatPKR(receipt.other)],
    ['Discount / Concession', `-${formatPKR(receipt.discount)}`],
    ['Late Fine', formatPKR(receipt.lateFine)],
  ];

  doc.setFillColor(32, 36, 43);
  doc.rect(margin, y, pageW - margin * 2, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('Fee Breakdown', margin + 4, y + 5.5);
  doc.text('Amount (PKR)', pageW - margin - 4, y + 5.5, { align: 'right' });
  y += 8;

  items.forEach(([k, v], i) => {
    if (i % 2 === 1) {
      doc.setFillColor(249, 249, 247);
      doc.rect(margin, y, pageW - margin * 2, 7.5, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 34, 41);
    doc.text(k, margin + 4, y + 5);
    doc.text(v, pageW - margin - 4, y + 5, { align: 'right' });
    y += 7.5;
  });

  y += 6;
  doc.setDrawColor(30, 34, 41);
  doc.roundedRect(margin, y, pageW - margin * 2, 20, 2, 2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Total Billed: ${formatPKR(receipt.totalAmount)}`, margin + 6, y + 8);
  doc.setTextColor(46, 139, 104);
  doc.text(`Paid Amount: ${formatPKR(receipt.paidAmount)}`, margin + 6, y + 15);
  doc.setTextColor(30, 34, 41);
  doc.text(
    `Remaining Balance: ${formatPKR(Math.max(0, receipt.totalAmount - receipt.paidAmount))}`,
    pageW - margin - 6,
    y + 12,
    { align: 'right' }
  );

  addPageFooters(doc, school.schoolName, margin);
  doc.save(`${safeFileName(`fee_receipt_${receipt.voucherNo}_${studentName}`)}.pdf`);
}

export async function exportReportCardPDF({
  school,
  student,
  classLabel,
  examTitle,
  marks,
  attendancePct,
  positionRank,
  published,
}: {
  school: SchoolSettings;
  student: Student;
  classLabel: string;
  examTitle: string;
  marks: { subject: string; totalMarks: number; obtainedMarks: number; remarks?: string }[];
  attendancePct: number;
  positionRank?: number;
  published?: boolean;
}): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 15;
  const pageW = doc.internal.pageSize.getWidth();
  let y = await drawSchoolHeader(
    doc,
    school,
    'OFFICIAL PROGRESS REPORT CARD',
    `${examTitle} · ${published ? 'Published Result' : 'Academic Evaluation'}`,
    margin
  );

  doc.setFillColor(249, 249, 247);
  doc.setDrawColor(217, 217, 211);
  doc.roundedRect(margin, y, pageW - margin * 2, 22, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 34, 41);
  doc.text(`Student Name: ${student.fullName}`, margin + 5, y + 7);
  doc.text(`Class / Roll: ${classLabel} · Roll #${student.rollNo}`, pageW - margin - 5, y + 7, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(`Father Name: ${student.fatherName}   ·   Adm #: ${student.admissionNo}`, margin + 5, y + 14.5);
  doc.text(`Term Attendance: ${attendancePct.toFixed(1)}%`, pageW - margin - 5, y + 14.5, { align: 'right' });

  y += 28;
  const usableW = pageW - margin * 2;
  const colW = [usableW * 0.3, usableW * 0.14, usableW * 0.14, usableW * 0.12, usableW * 0.3];
  const headers = ['Subject', 'Total', 'Obtained', 'Grade', 'Remarks'];

  doc.setFillColor(32, 36, 43);
  doc.rect(margin, y, usableW, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  let cx = margin;
  headers.forEach((h, i) => {
    doc.text(h, cx + 3, y + 5.4);
    cx += colW[i];
  });
  y += 8;

  let totalMax = 0;
  let totalObt = 0;
  marks.forEach((m, idx) => {
    totalMax += m.totalMarks;
    totalObt += m.obtainedMarks;
    const g = computeGradeAndGPA(m.totalMarks > 0 ? (m.obtainedMarks / m.totalMarks) * 100 : 0);
    if (idx % 2 === 1) {
      doc.setFillColor(249, 249, 247);
      doc.rect(margin, y, usableW, 8, 'F');
    }
    doc.setDrawColor(230, 230, 225);
    doc.line(margin, y + 8, pageW - margin, y + 8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 34, 41);
    let rx = margin;
    doc.text(m.subject, rx + 3, y + 5.4);
    rx += colW[0];
    doc.text(String(m.totalMarks), rx + 3, y + 5.4);
    rx += colW[1];
    doc.setFont('helvetica', 'bold');
    doc.text(String(m.obtainedMarks), rx + 3, y + 5.4);
    rx += colW[2];
    doc.text(g.grade, rx + 3, y + 5.4);
    rx += colW[3];
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(107, 112, 120);
    doc.text(m.remarks || 'Good effort', rx + 3, y + 5.4, { maxWidth: colW[4] - 4 });
    y += 8;
  });

  const overallPct = totalMax > 0 ? (totalObt / totalMax) * 100 : 0;
  const overallG = computeGradeAndGPA(overallPct);

  y += 8;
  doc.setFillColor(243, 243, 240);
  doc.roundedRect(margin, y, usableW, 16, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 34, 41);
  doc.text(`Total Marks: ${totalObt} / ${totalMax} (${overallPct.toFixed(1)}%)`, margin + 5, y + 7);
  doc.text(`Overall Grade: ${overallG.grade} (GPA ${overallG.gpa.toFixed(1)})`, margin + 5, y + 13);
  if (positionRank && positionRank > 0) {
    doc.text(`Class Position: #${positionRank}`, pageW - margin - 5, y + 10, { align: 'right' });
  }

  y += 38;
  doc.setDrawColor(30, 34, 41);
  doc.line(margin, y, margin + 50, y);
  doc.line(pageW - margin - 60, y, pageW - margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Class Teacher Signature', margin + 25, y + 5, { align: 'center' });
  doc.text(`${school.principalName} (Principal)`, pageW - margin - 30, y + 5, { align: 'center' });

  addPageFooters(doc, school.schoolName, margin);
  doc.save(`${safeFileName(`report_card_${student.fullName}_${examTitle}`)}.pdf`);
}

export async function exportSalarySlipPDF({
  school,
  row,
  teacher,
  staffSetup,
  netInWords,
}: {
  school: SchoolSettings;
  row: PayrollRunRow;
  teacher?: Teacher;
  staffSetup?: StaffSalarySetup;
  netInWords: string;
}): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 15;
  const pageW = doc.internal.pageSize.getWidth();
  const usableW = pageW - margin * 2;
  let y = await drawSchoolHeader(
    doc,
    school,
    `SALARY SLIP · ${row.month}`,
    `Status: ${row.status}  ·  Pay Mode: ${row.paymentMethod || staffSetup?.paymentMethod || 'Bank'}`,
    margin
  );

  doc.setFillColor(249, 249, 247);
  doc.setDrawColor(217, 217, 211);
  doc.roundedRect(margin, y, usableW, 20, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 34, 41);
  doc.text(row.staffName, margin + 5, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(107, 112, 120);
  doc.text(
    `${row.role} · ${staffSetup?.department || 'Faculty'} · ID: ${teacher?.employeeId || row.staffId}`,
    margin + 5,
    y + 13
  );
  doc.text(
    `Present: ${row.presentDays ?? 26}d   Late: ${row.lateDays ?? 0}d   Leave: ${row.leaveDays ?? 0}d   Absent: ${row.absentDays ?? 0}d`,
    pageW - margin - 5,
    y + 13,
    { align: 'right' }
  );
  y += 28;

  const houseRent = row.houseRent ?? staffSetup?.houseRent ?? 0;
  const medical = row.medical ?? staffSetup?.medical ?? 0;
  const transport = row.transport ?? staffSetup?.transport ?? 0;
  const costOfLiving = row.costOfLiving ?? staffSetup?.costOfLiving ?? 0;
  const incharge = row.inchargeAllowance ?? staffSetup?.inchargeAllowance ?? 0;
  const extraDuty = row.extraDuty ?? staffSetup?.extraDuty ?? 0;
  const hasItemized = houseRent + medical + transport + costOfLiving + incharge + extraDuty > 0;

  const eobi = row.eobiDeduction ?? 0;
  const pf = row.pfDeduction ?? 0;
  const tax = row.taxDeduction ?? Math.max(0, row.taxEobiDeduction - eobi);
  const otherDed = row.otherDeduction ?? 0;
  const totalEarnings = row.basic + row.allowances + row.bonus;
  const totalDeductions = row.attendanceDeduction + row.loanDeduction + tax + eobi + pf + otherDed;

  const earnings: [string, string][] = [
    ['Basic Salary', formatPKR(row.basic)],
    ...(hasItemized
      ? ([
          houseRent > 0 ? ['House Rent Allowance', formatPKR(houseRent)] : null,
          medical > 0 ? ['Medical Allowance', formatPKR(medical)] : null,
          transport > 0 ? ['Transport Allowance', formatPKR(transport)] : null,
          costOfLiving > 0 ? ['Cost of Living', formatPKR(costOfLiving)] : null,
          incharge > 0 ? ['Incharge Allowance', formatPKR(incharge)] : null,
          extraDuty > 0 ? ['Extra Duty Allowance', formatPKR(extraDuty)] : null,
        ].filter(Boolean) as [string, string][])
      : [['Fixed Allowances', formatPKR(row.allowances)] as [string, string]]),
    ['Bonus / Overtime', formatPKR(row.bonus)],
    ['Gross Earnings', formatPKR(totalEarnings)],
  ];

  const deductions: [string, string][] = [
    ['Income Tax', formatPKR(tax)],
    ['EOBI Contribution', formatPKR(eobi)],
    ['Provident Fund (PF)', formatPKR(pf)],
    ['Attendance Deduction', formatPKR(row.attendanceDeduction)],
    ['Loan / Advance', formatPKR(row.loanDeduction)],
    ...(otherDed > 0 ? [['Other Deductions', formatPKR(otherDed)] as [string, string]] : []),
    ['Total Deductions', formatPKR(totalDeductions)],
  ];

  const halfW = (usableW - 6) / 2;
  const drawSideTable = (title: string, items: [string, string][], startX: number, startY: number) => {
    doc.setFillColor(243, 243, 240);
    doc.setDrawColor(217, 217, 211);
    doc.rect(startX, startY, halfW, 7.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 34, 41);
    doc.text(title, startX + 3, startY + 5);
    doc.text('Amount', startX + halfW - 3, startY + 5, { align: 'right' });

    let ty = startY + 7.5;
    items.forEach(([k, v], i) => {
      const isLast = i === items.length - 1;
      doc.setFillColor(isLast ? 249 : 255, isLast ? 249 : 255, isLast ? 247 : 255);
      doc.rect(startX, ty, halfW, 7, 'FD');
      doc.setFont('helvetica', isLast ? 'bold' : 'normal');
      doc.setFontSize(8.2);
      doc.text(k, startX + 3, ty + 4.8);
      doc.text(v, startX + halfW - 3, ty + 4.8, { align: 'right' });
      ty += 7;
    });
    return ty;
  };

  const y1 = drawSideTable('Earnings', earnings, margin, y);
  const y2 = drawSideTable('Deductions', deductions, margin + halfW + 6, y);
  y = Math.max(y1, y2) + 8;

  doc.setDrawColor(30, 34, 41);
  doc.setLineWidth(0.6);
  doc.roundedRect(margin, y, usableW, 20, 2, 2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(107, 112, 120);
  doc.text('NET PAYABLE SALARY (IN WORDS)', margin + 5, y + 6.5);
  doc.setFontSize(9.5);
  doc.setTextColor(30, 34, 41);
  doc.text(netInWords, margin + 5, y + 13);

  doc.setFontSize(14);
  doc.text(formatPKR(row.netPayable), pageW - margin - 5, y + 12.5, { align: 'right' });

  y += 40;
  const sigW = (usableW - 20) / 3;
  ['Prepared By', 'Accountant', `Principal (${school.principalName})`].forEach((lbl, i) => {
    const sx = margin + i * (sigW + 10);
    doc.setLineWidth(0.35);
    doc.line(sx, y, sx + sigW, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.text(lbl, sx + sigW / 2, y + 5, { align: 'center' });
  });

  addPageFooters(doc, school.schoolName, margin);
  doc.save(`${safeFileName(`salary_slip_${row.staffName}_${row.month}`)}.pdf`);
}

export async function exportIdCardsPDF({
  school,
  students,
  classes,
  palette,
  academicYear,
}: {
  school: SchoolSettings;
  students: Student[];
  classes: SchoolClass[];
  palette: { header: string; accent: string; badge: string };
  academicYear: string;
}): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoPng = await loadImageAsDataUrl(school.logoUrl);

  const margin = 14;
  const gapX = 10;
  const gapY = 10;
  const cardW = 86;
  const cardH = 54;

  const hexToRgb = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  };
  const [hr, hg, hb] = hexToRgb(palette.header);

  for (let i = 0; i < students.length; i++) {
    const slotOnPage = i % 8;
    if (i > 0 && slotOnPage === 0) {
      doc.addPage();
    }
    const col = slotOnPage % 2;
    const row = Math.floor(slotOnPage / 2);
    const x = margin + col * (cardW + gapX);
    const y = margin + row * (cardH + gapY);

    const stu = students[i];
    const clsName = classes.find((c) => c.id === stu.classId)?.name || '';
    const stuPhoto = await loadImageAsDataUrl(stu.photoUrl);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(210, 210, 204);
    doc.roundedRect(x, y, cardW, cardH, 3, 3, 'FD');

    doc.setFillColor(hr, hg, hb);
    doc.roundedRect(x, y, cardW, 13, 3, 3, 'F');
    doc.rect(x, y + 8, cardW, 5, 'F');

    if (logoPng) {
      try {
        doc.addImage(logoPng, 'PNG', x + 3, y + 2.5, 8, 8);
      } catch {
        // ignore
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(255, 255, 255);
    doc.text(school.schoolName.slice(0, 32), x + 13, y + 6.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.text(`STUDENT IDENTITY CARD · ${academicYear}`, x + 13, y + 10.5);

    if (stuPhoto) {
      try {
        doc.addImage(stuPhoto, 'PNG', x + 4, y + 16, 16, 19);
      } catch {
        // fallback below
      }
    } else {
      doc.setFillColor(238, 243, 240);
      doc.roundedRect(x + 4, y + 16, 16, 19, 2, 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(hr, hg, hb);
      const initials = stu.fullName
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
      doc.text(initials, x + 12, y + 27, { align: 'center' });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 34, 41);
    doc.text(stu.fullName, x + 23, y + 20, { maxWidth: 44 });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(88, 93, 102);
    doc.text(`S/O: ${stu.fatherName}`, x + 23, y + 24.5, { maxWidth: 44 });
    doc.text(`Class: ${clsName} - ${stu.section}  ·  Roll: ${stu.rollNo}`, x + 23, y + 29);
    doc.text(`Adm #: ${stu.admissionNo}`, x + 23, y + 33.5);
    doc.text(`Emergency: ${stu.emergencyContact || stu.contact}`, x + 23, y + 38);

    // Compact QR verification box
    doc.setDrawColor(hr, hg, hb);
    doc.rect(x + cardW - 17, y + 17, 13, 13);
    doc.setFontSize(5.5);
    doc.setTextColor(hr, hg, hb);
    doc.text('QR', x + cardW - 10.5, y + 23, { align: 'center' });
    doc.text(stu.admissionNo, x + cardW - 10.5, y + 27, { align: 'center' });

    doc.setDrawColor(230, 230, 225);
    doc.line(x + 4, y + 43, x + cardW - 4, y + 43);
    doc.setFontSize(6.2);
    doc.setTextColor(107, 112, 120);
    doc.text(`${school.phone}  ·  Valid Session ${academicYear}`, x + 4, y + 48.5);
    doc.text('Principal Sig.', x + cardW - 4, y + 48.5, { align: 'right' });
  }

  doc.save(`${safeFileName(`student_id_cards_${todayISO()}`)}.pdf`);
}

export async function exportQuestionPaperPDF({
  school,
  className,
  subject,
  setVariant,
  totalMarks,
  durationMins,
  questionsText,
  watermark,
}: {
  school: SchoolSettings;
  className: string;
  subject: string;
  setVariant?: string;
  totalMarks?: number;
  durationMins?: number;
  questionsText: string;
  watermark?: string;
}): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 15;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const usableW = pageW - margin * 2;

  let y = await drawSchoolHeader(
    doc,
    school,
    `${subject.toUpperCase()} (${setVariant || 'Set A'})`,
    `Class: ${className}   ·   Max Marks: ${totalMarks || 100}   ·   Time Allowed: ${durationMins || 120} mins`,
    margin
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 34, 41);
  const lines = doc.splitTextToSize(questionsText || 'No question content provided.', usableW);

  lines.forEach((line: string) => {
    if (y > pageH - 22) {
      doc.addPage();
      y = 16;
    }
    doc.text(line, margin, y);
    y += 5.4;
  });

  if (watermark) {
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(120, 125, 132);
      doc.text(watermark, margin, pageH - 14);
    }
  }

  addPageFooters(doc, school.schoolName, margin);
  doc.save(`${safeFileName(`paper_${className}_${subject}_${setVariant || 'SetA'}`)}.pdf`);
}
