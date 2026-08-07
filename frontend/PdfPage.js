/**
 * Renders one page of a PDF to a <canvas> with an absolutely-positioned overlay
 * layer on top (via the `renderOverlay` render prop). Uses pdf.js.
 *
 * Geometry passed to renderOverlay lets callers convert stored fractional
 * coordinates to pixels:
 *   leftPx = xPct * renderedWidth, topPx = yPct * renderedHeight,
 *   fontPx = fontSizePt * (renderedWidth / pageWidthPt)
 */

import {useEffect, useRef, useState} from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {useTheme} from './ui';

// pdf.js worker. `new URL(..., import.meta.url)` lets the (webpack-based) CLI
// bundler emit the worker as a local asset — self-hosted, no CSP issues. If a
// bundler can't resolve it, swap to the CDN line below (pinned to the version).
try {
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
} catch {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
}

const docCache = new Map();
function getDocument(url) {
  let cached = docCache.get(url);
  if (!cached) {
    cached = pdfjsLib.getDocument({url}).promise;
    docCache.set(url, cached);
  }
  return cached;
}

export function PdfPage({url, page, width, onNumPages, renderOverlay}) {
  const t = useTheme();
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);
  const [geometry, setGeometry] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setLoading(true);

    (async () => {
      try {
        const pdf = await getDocument(url);
        if (cancelled) return;
        if (onNumPages) onNumPages(pdf.numPages);

        const pageNumber = Math.min(Math.max(page + 1, 1), pdf.numPages);
        const pdfPage = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const unscaled = pdfPage.getViewport({scale: 1});
        const scale = width / unscaled.width;
        const viewport = pdfPage.getViewport({scale});

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (renderTaskRef.current) renderTaskRef.current.cancel();
        const task = pdfPage.render({canvasContext: ctx, viewport});
        renderTaskRef.current = task;
        await task.promise;
        if (cancelled) return;

        setGeometry({
          renderedWidth: viewport.width,
          renderedHeight: viewport.height,
          pageWidthPt: unscaled.width,
          pageHeightPt: unscaled.height,
        });
        setLoading(false);
      } catch (err) {
        const name = err && err.name;
        if (name === 'RenderingCancelledException' || cancelled) return;
        setError((err && err.message) || 'Failed to render PDF');
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) renderTaskRef.current.cancel();
    };
  }, [url, page, width, onNumPages]);

  if (error) {
    return (
      <div style={{padding: 12, borderRadius: 8, background: 'rgba(220,4,59,0.1)', color: t.danger}}>
        Could not render PDF: {error}
      </div>
    );
  }

  return (
    <div style={{position: 'relative', width, lineHeight: 0}}>
      <canvas ref={canvasRef} style={{display: 'block', borderRadius: 4, boxShadow: '0 1px 4px rgba(0,0,0,0.15)'}} />
      {loading && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: t.subtle,
            fontSize: 13,
          }}
        >
          Rendering page…
        </div>
      )}
      {geometry && renderOverlay && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: geometry.renderedWidth,
            height: geometry.renderedHeight,
          }}
        >
          {renderOverlay(geometry)}
        </div>
      )}
    </div>
  );
}
