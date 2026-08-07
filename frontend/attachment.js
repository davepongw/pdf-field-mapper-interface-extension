/** Return the first PDF attachment on a record's attachment field, or null. */
export function getPdfAttachment(record, pdfField) {
  const value = record.getCellValue(pdfField);
  if (!Array.isArray(value) || value.length === 0) return null;
  const pdf = value.find((a) => a.type === 'application/pdf' || /\.pdf$/i.test(a.filename || ''));
  return pdf || value[0];
}
