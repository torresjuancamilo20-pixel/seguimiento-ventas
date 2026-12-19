/** Descarga un CSV (UTF-8 con BOM para que Excel lo abra con tildes). */
export function downloadCsv(name: string, header: string[], rows: (string | number | undefined)[][]) {
  const esc = (x: string | number | undefined) => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const csv = [header, ...rows].map(r => r.map(esc).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click();
}
