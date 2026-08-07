/**
 * One placement rendered over the PDF. mode='edit' shows the field name and is
 * draggable; mode='preview' shows the record's value and is inert. Position is
 * driven by the page geometry + the placement's fractional coordinates.
 */

import {useRef} from 'react';

export function PlacementBox({placement, geometry, mode, label, selected, onSelect, onMove, onMoveCommit}) {
  const dragging = useRef(false);
  const grabOffset = useRef({dx: 0, dy: 0});

  const {renderedWidth, renderedHeight, pageWidthPt} = geometry;
  const leftPx = placement.xPct * renderedWidth;
  const topPx = placement.yPct * renderedHeight;
  const widthPx = placement.widthPct * renderedWidth;
  const fontPx = placement.fontSize * (renderedWidth / pageWidthPt);

  const onPointerDown = (e) => {
    if (mode !== 'edit') return;
    e.stopPropagation();
    if (onSelect) onSelect(placement.id);
    dragging.current = true;
    e.target.setPointerCapture(e.pointerId);
    // Record where inside the box the pointer grabbed, in the overlay's
    // coordinate space, so the box tracks the cursor exactly (no jump).
    const parent = e.currentTarget.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : {left: 0, top: 0};
    grabOffset.current = {dx: e.clientX - rect.left - leftPx, dy: e.clientY - rect.top - topPx};
  };

  const onPointerMove = (e) => {
    if (!dragging.current || mode !== 'edit') return;
    const parent = e.currentTarget.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const newLeft = e.clientX - rect.left - grabOffset.current.dx;
    const newTop = e.clientY - rect.top - grabOffset.current.dy;
    const xPct = Math.min(1, Math.max(0, newLeft / renderedWidth));
    const yPct = Math.min(1, Math.max(0, newTop / renderedHeight));
    if (onMove) onMove(placement.id, xPct, yPct);
  };

  const onPointerUp = (e) => {
    if (!dragging.current) return;
    dragging.current = false;
    e.target.releasePointerCapture(e.pointerId);
    if (onMoveCommit) onMoveCommit();
  };

  const justify =
    placement.align === 'center' ? 'center' : placement.align === 'right' ? 'flex-end' : 'flex-start';

  const style = {
    position: 'absolute',
    left: leftPx,
    top: topPx,
    width: widthPx,
    minHeight: fontPx * 1.2,
    fontSize: fontPx,
    lineHeight: 1.2,
    color: placement.color,
    display: 'flex',
    justifyContent: justify,
    alignItems: 'flex-start',
    textAlign: placement.align,
    boxSizing: 'border-box',
    userSelect: 'none',
    touchAction: 'none',
    overflow: 'hidden',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  };

  if (mode === 'edit') {
    style.cursor = dragging.current ? 'grabbing' : 'grab';
    style.padding = '1px 2px';
    style.border = selected ? '1.5px solid rgb(22,110,225)' : '1px dashed rgb(151,154,160)';
    style.background = selected ? 'rgba(22,110,225,0.10)' : 'rgba(151,154,160,0.12)';
    style.borderRadius = 3;
  }

  return (
    <div
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      title={mode === 'edit' ? 'Drag to reposition' : undefined}
    >
      {label || (mode === 'edit' ? '(empty)' : '')}
    </div>
  );
}
