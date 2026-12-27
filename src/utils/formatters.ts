export function formatPKR(amount: number | undefined | null): string {
  const num = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  return `PKR ${num.toLocaleString('en-US')}`;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeGradeAndGPA(pct: number): { grade: string; gpa: number; passed: boolean } {
  if (pct >= 90) return { grade: 'A+', gpa: 4.0, passed: true };
  if (pct >= 80) return { grade: 'A', gpa: 3.7, passed: true };
  if (pct >= 70) return { grade: 'B+', gpa: 3.3, passed: true };
  if (pct >= 60) return { grade: 'B', gpa: 3.0, passed: true };
  if (pct >= 50) return { grade: 'C', gpa: 2.3, passed: true };
  if (pct >= 40) return { grade: 'D', gpa: 1.7, passed: true };
  return { grade: 'F', gpa: 0.0, passed: false };
}

export function exportToCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportToExcelXLS(
  filename: string,
  title: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const escapeHtml = (val: string | number) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const html = `
  <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head><meta charset="utf-8" /></head>
    <body>
      <h3>${escapeHtml(title)}</h3>
      <table border="1" cellspacing="0" cellpadding="6">
        <thead>
          <tr style="background:#0F5C45;color:#FFFFFF;font-weight:bold;">
            ${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (row) =>
                `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`
            )
            .join('')}
        </tbody>
      </table>
    </body>
  </html>`;

  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
