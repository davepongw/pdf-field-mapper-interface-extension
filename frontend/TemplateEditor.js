/**
 * Design mode: drop data-table fields onto a template PDF and save the layout to
 * the template record's mapping (JSON) field.
 */

import {useEffect, useMemo, useRef, useState} from 'react';
import {PdfPage} from './PdfPage';
import {PlacementBox} from './PlacementBox';
import {getPdfAttachment} from './attachment';
import {useElementWidth} from './useElementWidth';
import {Button, Select, useTheme} from './ui';
import {
  addPlacement,
  generateId,
  parseMapping,
  removePlacement,
  serializeMapping,
  updatePlacement,
} from './mapping';

export function TemplateEditor({templatesTable, templateRecord, pdfField, mappingField, dataTable}) {
  const t = useTheme();
  const stageRef = useRef(null);
  const stageWidth = useElementWidth(stageRef);

  const [mapping, setMapping] = useState(() => parseMapping(templateRecord.getCellValue(mappingField)));
  const [page, setPage] = useState(0);
  const [numPages, setNumPages] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [saveState, setSaveState] = useState('idle');
  const [fieldQuery, setFieldQuery] = useState('');

  useEffect(() => {
    setMapping(parseMapping(templateRecord.getCellValue(mappingField)));
    setPage(0);
    setSelectedId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateRecord.id, mappingField.id]);

  const pdf = getPdfAttachment(templateRecord, pdfField);

  const canWrite = templatesTable.hasPermissionToUpdateRecords([
    {id: templateRecord.id, fields: {[mappingField.id]: undefined}},
  ]);

  const persist = async (next) => {
    if (!canWrite) return;
    setSaveState('saving');
    try {
      await templatesTable.updateRecordAsync(templateRecord, {[mappingField.id]: serializeMapping(next)});
      setSaveState('idle');
    } catch {
      setSaveState('error');
    }
  };

  const commit = (next) => {
    setMapping(next);
    persist(next);
  };

  const fieldsById = useMemo(() => {
    const map = new Map();
    for (const f of dataTable.fields) map.set(f.id, f);
    return map;
  }, [dataTable]);

  const addField = (field) => {
    const placement = {
      id: generateId(),
      fieldId: field.id,
      page,
      xPct: 0.4,
      yPct: 0.45,
      widthPct: 0.3,
      fontSize: 12,
      align: 'left',
      color: '#111827',
    };
    setSelectedId(placement.id);
    commit(addPlacement(mapping, placement));
  };

  const selected = mapping.placements.find((p) => p.id === selectedId) || null;
  const pagePlacements = mapping.placements.filter((p) => p.page === page);

  const q = fieldQuery.trim().toLowerCase();
  const visibleFields = q
    ? dataTable.fields.filter((f) => f.name.toLowerCase().includes(q))
    : dataTable.fields;

  return (
    <div style={{display: 'flex', gap: 16, height: '100%', padding: 12, boxSizing: 'border-box'}}>
      {/* PDF stage */}
      <div style={{flex: '1 1 auto', minWidth: 0, overflow: 'auto'}}>
        {!canWrite && (
          <div
            style={{
              marginBottom: 8,
              padding: '8px 10px',
              borderRadius: 6,
              background: 'rgba(255,186,5,0.15)',
              border: `1px solid ${t.border}`,
              color: t.text,
              fontSize: 12,
              lineHeight: 1.4,
            }}
          >
            <b>Read-only:</b> this interface can’t save changes to the “{templatesTable.name}” table, so
            placements you add or move here <b>won’t persist</b>. Author the mapping in the dashboard
            extension (which has edit access), or give this interface edit access to that table.
          </div>
        )}
        <div style={{display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8}}>
          <Button disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))} title="Previous page">
            ‹
          </Button>
          <span style={{color: t.text, fontSize: 13}}>
            Page {page + 1} of {numPages}
          </span>
          <Button
            disabled={page >= numPages - 1}
            onClick={() => setPage((p) => Math.min(numPages - 1, p + 1))}
            title="Next page"
          >
            ›
          </Button>
          <div style={{flex: '1 1 auto'}} />
          <SaveIndicator state={saveState} canWrite={canWrite} theme={t} />
        </div>

        <div ref={stageRef} style={{width: '100%'}}>
          {!pdf ? (
            <Panel theme={t}>This template has no PDF in the attachment field. Add one and reopen.</Panel>
          ) : stageWidth > 0 ? (
            <PdfPage
              url={pdf.url}
              page={page}
              width={Math.min(stageWidth, 900)}
              onNumPages={setNumPages}
              renderOverlay={(geometry) =>
                pagePlacements.map((p) => (
                  <PlacementBox
                    key={p.id}
                    placement={p}
                    geometry={geometry}
                    mode="edit"
                    label={(fieldsById.get(p.fieldId) || {}).name || '(deleted field)'}
                    selected={p.id === selectedId}
                    onSelect={setSelectedId}
                    onMove={(id, xPct, yPct) => setMapping((m) => updatePlacement(m, id, {xPct, yPct}))}
                    onMoveCommit={() => commit(mapping)}
                  />
                ))
              }
            />
          ) : null}
        </div>
      </div>

      {/* Sidebar */}
      <div
        style={{
          flex: '0 0 280px',
          overflowY: 'auto',
          borderLeft: `1px solid ${t.border}`,
          paddingLeft: 12,
          color: t.text,
        }}
      >
        <h3 style={{margin: '0 0 8px', fontSize: 15}}>Add a field</h3>
        <p style={{margin: '0 0 8px', fontSize: 12, color: t.subtle}}>
          Click a field to drop it on page {page + 1}, then drag it into place.
        </p>
        <div style={{position: 'relative', marginBottom: 10}}>
          <input
            type="text"
            value={fieldQuery}
            onChange={(e) => setFieldQuery(e.target.value)}
            placeholder="Search fields…"
            aria-label="Search fields"
            style={{
              font: 'inherit',
              fontSize: 13,
              width: '100%',
              boxSizing: 'border-box',
              padding: '6px 26px 6px 9px',
              borderRadius: 6,
              border: `1px solid ${t.border}`,
              background: t.bg,
              color: t.text,
            }}
          />
          {fieldQuery && (
            <button
              type="button"
              onClick={() => setFieldQuery('')}
              aria-label="Clear search"
              title="Clear"
              style={{
                position: 'absolute',
                right: 6,
                top: '50%',
                transform: 'translateY(-50%)',
                border: 'none',
                background: 'transparent',
                color: t.subtle,
                cursor: 'pointer',
                fontSize: 15,
                lineHeight: 1,
                padding: 2,
              }}
            >
              ×
            </button>
          )}
        </div>
        <div style={{display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16}}>
          {visibleFields.length === 0 ? (
            <span style={{fontSize: 12, color: t.subtle}}>No fields match “{fieldQuery}”.</span>
          ) : (
            visibleFields.map((f) => (
              <Button key={f.id} onClick={() => addField(f)}>
                + {f.name}
              </Button>
            ))
          )}
        </div>

        {selected ? (
          <Inspector
            key={selected.id}
            placement={selected}
            numPages={numPages}
            fieldName={(fieldsById.get(selected.fieldId) || {}).name || '(deleted field)'}
            theme={t}
            onChange={(patch) => commit(updatePlacement(mapping, selected.id, patch))}
            onRemove={() => {
              commit(removePlacement(mapping, selected.id));
              setSelectedId(null);
            }}
          />
        ) : (
          <Panel theme={t}>Select a placement on the PDF to edit its size, alignment, page, and color.</Panel>
        )}
      </div>
    </div>
  );
}

function SaveIndicator({state, canWrite, theme}) {
  if (!canWrite) return <span style={{fontSize: 12, color: theme.subtle}}>Read-only</span>;
  if (state === 'saving') return <span style={{fontSize: 12, color: theme.subtle}}>Saving…</span>;
  if (state === 'error') return <span style={{fontSize: 12, color: theme.danger}}>Save failed</span>;
  return <span style={{fontSize: 12, color: theme.subtle}}>✓ Saved</span>;
}

function Panel({theme, children}) {
  return (
    <div style={{padding: 10, borderRadius: 8, background: theme.panel, color: theme.subtle, fontSize: 12}}>
      {children}
    </div>
  );
}

function Label({theme, children}) {
  return <div style={{fontSize: 12, color: theme.subtle, margin: '0 0 4px'}}>{children}</div>;
}

function numInput(theme) {
  return {
    font: 'inherit',
    fontSize: 13,
    width: '100%',
    boxSizing: 'border-box',
    padding: '5px 8px',
    borderRadius: 6,
    border: `1px solid ${theme.border}`,
    background: theme.bg,
    color: theme.text,
    marginBottom: 8,
  };
}

function clampNum(raw, min, max, fallback) {
  const n = parseFloat(raw);
  if (!isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function Inspector({placement, numPages, fieldName, theme, onChange, onRemove}) {
  const pageOptions = Array.from({length: numPages}, (_, i) => ({value: String(i), label: `Page ${i + 1}`}));
  return (
    <div>
      <h3 style={{margin: '0 0 8px', fontSize: 15}}>{fieldName}</h3>

      <Label theme={theme}>Page</Label>
      <Select
        value={String(placement.page)}
        onChange={(v) => onChange({page: Number(v)})}
        options={pageOptions}
        style={{width: '100%', maxWidth: '100%', marginBottom: 8}}
      />

      <Label theme={theme}>Font size (pt)</Label>
      <input
        type="number"
        min="4"
        max="96"
        value={placement.fontSize}
        onChange={(e) => onChange({fontSize: clampNum(e.target.value, 4, 96, 12)})}
        style={numInput(theme)}
      />

      <Label theme={theme}>Box width (% of page)</Label>
      <input
        type="number"
        min="5"
        max="100"
        value={Math.round(placement.widthPct * 100)}
        onChange={(e) => onChange({widthPct: clampNum(e.target.value, 5, 100, 30) / 100})}
        style={numInput(theme)}
      />

      <Label theme={theme}>Alignment</Label>
      <Select
        value={placement.align}
        onChange={(v) => onChange({align: v})}
        options={[
          {value: 'left', label: 'Left'},
          {value: 'center', label: 'Center'},
          {value: 'right', label: 'Right'},
        ]}
        style={{width: '100%', maxWidth: '100%', marginBottom: 8}}
      />

      <Label theme={theme}>Color</Label>
      <input
        type="color"
        value={placement.color}
        onChange={(e) => onChange({color: e.target.value})}
        aria-label="Text color"
        style={{width: '100%', height: 32, border: 'none', background: 'none', cursor: 'pointer', marginBottom: 16}}
      />

      <Button variant="danger" onClick={onRemove}>
        Remove placement
      </Button>
    </div>
  );
}
