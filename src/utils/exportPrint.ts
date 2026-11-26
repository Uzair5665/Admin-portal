export const OFFICIAL_SCHOOL_NAME = 'Master School System' as const;
export const OFFICIAL_SCHOOL_LOGO = '/assets/aistudio/image_15674ac5.png';

export function exportToCsv(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]): void {
  const escapeCell = (val: string | number | boolean | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatCurrency(amount: number, symbol = 'PKR '): string {
  return `${symbol}${Number(amount || 0).toLocaleString('en-US')}`;
}

export function calculateGrade(
  percentage: number,
  scale = { gradeAPlusMin: 90, gradeAMin: 80, gradeBMin: 70, gradeCMin: 60, gradeDMin: 50 }
): { grade: string; passed: boolean } {
  if (percentage >= scale.gradeAPlusMin) return { grade: 'A+', passed: true };
  if (percentage >= scale.gradeAMin) return { grade: 'A', passed: true };
  if (percentage >= scale.gradeBMin) return { grade: 'B', passed: true };
  if (percentage >= scale.gradeCMin) return { grade: 'C', passed: true };
  if (percentage >= scale.gradeDMin) return { grade: 'D', passed: true };
  return { grade: 'F', passed: false };
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '—';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}
