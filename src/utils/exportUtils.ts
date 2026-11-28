import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { TimetableEntry } from '../types';

export function exportCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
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

export function exportTimetablePdf(
  title: string,
  subtitle: string,
  entries: TimetableEntry[],
  filename = 'timetable_report.pdf'
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFillColor(15, 30, 54);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 64, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('College Time Table Management System', 36, 28);
  doc.setFontSize(11);
  doc.text(`${title}  ·  ${subtitle}`, 36, 48);

  const tableRows = entries.map((e) => [
    e.day_of_week,
    `${e.start_time} - ${e.end_time}`,
    `${e.course_code} ${e.semester_name} (${e.section_name})`,
    `${e.subject_code} · ${e.subject_name}`,
    e.faculty_name,
    `${e.room_number} (${e.building})`,
  ]);

  autoTable(doc, {
    startY: 82,
    head: [['Day', 'Time Slot', 'Class', 'Subject', 'Faculty', 'Classroom']],
    body: tableRows,
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 36, right: 36 },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function exportGenericTablePdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  filename: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFillColor(15, 30, 54);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 64, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(title, 36, 28);
  doc.setFontSize(10);
  doc.text(subtitle, 36, 48);

  autoTable(doc, {
    startY: 82,
    head: [headers],
    body: rows,
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 36, right: 36 },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}
