/**
 * Parse / serialize / mutate the mapping JSON stored in a long-text field on
 * each template record. Defensive: malformed input yields a valid empty mapping
 * rather than throwing.
 *
 * A placement = { id, fieldId, page, xPct, yPct, widthPct, fontSize, align, color }
 * Coordinates are fractions (0..1) of page width/height so they're resolution
 * independent; fontSize is in PDF points.
 */

export const MAPPING_VERSION = 1;
const ALIGNS = ['left', 'center', 'right'];

export function emptyMapping() {
  return {version: MAPPING_VERSION, placements: []};
}

export function generateId() {
  return 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function clamp01(n, fallback) {
  const v = typeof n === 'number' && isFinite(n) ? n : fallback;
  return Math.min(1, Math.max(0, v));
}

function coercePlacement(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.fieldId !== 'string' || !raw.fieldId) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : generateId(),
    fieldId: raw.fieldId,
    page: Number.isInteger(raw.page) ? raw.page : 0,
    xPct: clamp01(raw.xPct, 0.1),
    yPct: clamp01(raw.yPct, 0.1),
    widthPct: clamp01(raw.widthPct, 0.3) || 0.3,
    fontSize: typeof raw.fontSize === 'number' && raw.fontSize > 0 ? raw.fontSize : 12,
    align: ALIGNS.includes(raw.align) ? raw.align : 'left',
    color: typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color) ? raw.color : '#111827',
  };
}

export function parseMapping(raw) {
  if (raw == null || raw === '') return emptyMapping();
  let data = raw;
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch {
      return emptyMapping();
    }
  }
  if (!data || typeof data !== 'object') return emptyMapping();
  const placements = Array.isArray(data.placements)
    ? data.placements.map(coercePlacement).filter(Boolean)
    : [];
  return {version: MAPPING_VERSION, placements};
}

export function serializeMapping(mapping) {
  return JSON.stringify(mapping, null, 2);
}

export function addPlacement(mapping, placement) {
  return {...mapping, placements: [...mapping.placements, placement]};
}

export function updatePlacement(mapping, id, patch) {
  return {
    ...mapping,
    placements: mapping.placements.map((p) => (p.id === id ? {...p, ...patch} : p)),
  };
}

export function removePlacement(mapping, id) {
  return {...mapping, placements: mapping.placements.filter((p) => p.id !== id)};
}
