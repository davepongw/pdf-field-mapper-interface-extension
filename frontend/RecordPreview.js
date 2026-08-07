/**
 * Preview mode: render a template PDF with a chosen record's values overlaid,
 * and generate a flattened PDF for download.
 */

import {useMemo, useRef, useState} from 'react';
import {PdfPage} from './PdfPage';
import {PlacementBox} from './PlacementBox';
import {getPdfAttachment} from './attachment';
import {useElementWidth} from './useElementWidth';
import {parseMapping} from './mapping';
import {buildFilledPdf, downloadPdf} from './pdfExport';
import {Button, useTheme} from './ui';

export function RecordPreview({templateRecord, dataRecord, pdfField, mappingField, dataTable}) {
  const t = useTheme();
  const stageRef = useRef(null);
  const stageWidth = useElementWidth(stageRef);
  const [page, setPage] = useState(0);
  const [numPages, setNumPages] = useState(1);
  const [downloadState, setDownloadState] = useState('idle');

  const pdf = getPdfAttachment(templateRecord, pdfField);
  const mapping = parseMapping(templateRecord.getCellValue(mappingField));
  const pagePlacements = mapping.placements.filter((p) => p.page === page);

  const fieldsById = useMemo(() => {
    const map = new Map();
    for (const f of dataTable.fields) map.set(f.id, f);
    return map;
  }, [dataTable]);

  const valueFor = (fieldId) => {
    const field = fieldsById.get(fieldId);
    return field ? dataRecord.getCellValueAsString(field) : '';
  };

  const handleDownload = async () => {
    if (!pdf) return;
    setDownloadState('working');
    try {
      const bytes = await buildFilledPdf(pdf.url, mapping, valueFor);
      const filename = `${templateRecord.name || 'template'} - ${dataRecord.name || 'record'}.pdf`;
      downloadPdf(bytes, filename);
      setDownloadState('idle');
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('PDF export failed:', err);
      setDownloadState('error');
    }
  };

  if (!pdf) {
    return (
      <div style={{margin: 12, padding: 16, borderRadius: 8, background: t.panel, color: t.subtle, textAlign: 'center'}}>
        The selected template has no PDF attached.
      </div>
    );
  }

  return (
    <div style={{padding: 12, height: '100%', overflow: 'auto', boxSizing: 'border-box'}}>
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
        <span style={{fontSize: 12, color: t.subtle}}>
          {mapping.placements.length} mapped field{mapping.placements.length === 1 ? '' : 's'}
        </span>
        {downloadState === 'error' && <span style={{fontSize: 12, color: t.danger}}>Export failed</span>}
        <Button
          variant="primary"
          disabled={mapping.placements.length === 0 || downloadState === 'working'}
          onClick={handleDownload}
        >
          {downloadState === 'working' ? 'Generating…' : 'Download PDF'}
        </Button>
      </div>

      <div ref={stageRef} style={{width: '100%'}}>
        {stageWidth > 0 && (
          <PdfPage
            url={pdf.url}
            page={page}
            width={Math.min(stageWidth, 900)}
            onNumPages={setNumPages}
            renderOverlay={(geometry) =>
              pagePlacements.map((p) => (
                <PlacementBox key={p.id} placement={p} geometry={geometry} mode="preview" label={valueFor(p.fieldId)} />
              ))
            }
          />
        )}
      </div>

      {mapping.placements.length === 0 && (
        <div style={{marginTop: 8, padding: 10, borderRadius: 8, background: t.panel, color: t.subtle, fontSize: 12}}>
          This template has no field mappings yet. Switch to Design mode to place fields on it.
        </div>
      )}
    </div>
  );
}
