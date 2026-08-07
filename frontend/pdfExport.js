/**
 * Generate a flattened PDF: load the template file and draw each mapped field's
 * value onto it at the stored position, then return the bytes for download.
 *
 * Stored positions are top-left fractions of the page; pdf-lib's origin is
 * bottom-left and drawText places the baseline, so:
 *   x         = xPct * pageWidth
 *   baselineY = pageHeight - (yPct * pageHeight) - fontSize
 */

import {PDFDocument, StandardFonts, rgb} from 'pdf-lib';

function hexToColor(hex) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex || '');
  if (!m) return rgb(0, 0, 0);
  const n = parseInt(m[1], 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function wrapLine(text, font, size, maxWidth) {
  if (!text) return [''];
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * @param {string} templateUrl signed attachment URL of the template PDF
 * @param {{placements: Array}} mapping
 * @param {(fieldId: string) => string} getValue
 * @returns {Promise<Uint8Array>}
 */
export async function buildFilledPdf(templateUrl, mapping, getValue) {
  const res = await fetch(templateUrl);
  if (!res.ok) throw new Error(`Could not download the template PDF (HTTP ${res.status}).`);
  const templateBytes = await res.arrayBuffer();

  const doc = await PDFDocument.load(templateBytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();

  for (const p of mapping.placements) {
    const page = pages[p.page];
    if (!page) continue;
    const value = getValue(p.fieldId);
    if (!value) continue;

    const {width, height} = page.getSize();
    const boxWidth = Math.max(1, p.widthPct * width);
    const size = p.fontSize;
    const color = hexToColor(p.color);
    const boxLeft = p.xPct * width;

    const lines = value.split(/\r?\n/).flatMap((l) => wrapLine(l, font, size, boxWidth));
    const lineHeight = size * 1.2;
    let baselineY = height - p.yPct * height - size;

    for (const line of lines) {
      const textWidth = font.widthOfTextAtSize(line, size);
      let x = boxLeft;
      if (p.align === 'center') x = boxLeft + (boxWidth - textWidth) / 2;
      else if (p.align === 'right') x = boxLeft + boxWidth - textWidth;
      page.drawText(line, {x, y: baselineY, size, font, color});
      baselineY -= lineHeight;
    }
  }

  return doc.save();
}

export function downloadPdf(bytes, filename) {
  const blob = new Blob([bytes], {type: 'application/pdf'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/[\\/:*?"<>|]+/g, '_');
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
