import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Lock,
  Move,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type {
  ActiveTextStyle,
  EditorTool,
  PageElement,
  RenderedPageData,
  TextSpanInfo,
} from '../types/editor';
import type { CutoutAnalysisResult, MarqueeRect } from '../utils/cutoutEngine';
import { formatFontFamilyName, getCssFontFamily } from '../utils/pdfEngine';

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface PdfCanvasWorkspaceProps {
  page: RenderedPageData;
  elements: PageElement[];
  selectedId: string | null;
  activeTool: EditorTool;
  activeStyle: ActiveTextStyle;
  zoom: number;
  snapToGrid: boolean;
  showAlignmentGuides: boolean;
  snapToGuides: boolean;
  formValues: Record<string, string>;
  marqueeRect: MarqueeRect | null;
  marqueeAnalysis: CutoutAnalysisResult | null;
  bgTolerance: number;
  onSelectElement: (id: string | null) => void;
  onCreateElement: (
    tool: 'whiteout' | 'text' | 'formField',
    rect: { x: number; y: number; width: number; height: number }
  ) => void;
  onPreviewUpdateElement: (id: string, patch: Partial<PageElement>) => void;
  onCommitHistorySnapshot: () => void;
  onPickTextSpanStyle: (span: TextSpanInfo) => void;
  onToggleCheckboxField: (fieldKey: string, currentVal: string) => void;
  onMarqueeChange: (rect: MarqueeRect | null) => void;
  onBgToleranceChange: (tol: number) => void;
  onCutAndMoveMarquee: () => string | null;
  onCopyMarquee: () => void;
  onDeleteMarquee: () => void;
  onConvertMarqueeToText: () => void;
}

type InteractionState =
  | { mode: 'none' }
  | {
      mode: 'creating';
      tool: 'whiteout' | 'text' | 'formField' | 'cutout';
      startX: number;
      startY: number;
      curX: number;
      curY: number;
    }
  | {
      mode: 'moving';
      id: string;
      startPointerX: number;
      startPointerY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
      moved: boolean;
    }
  | {
      mode: 'resizing';
      id: string;
      elType: PageElement['type'];
      handle: ResizeHandle;
      startPointerX: number;
      startPointerY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
      lockAspect: boolean;
      aspectRatio: number;
      resized: boolean;
    };

export const PdfCanvasWorkspace: React.FC<PdfCanvasWorkspaceProps> = ({
  page,
  elements,
  selectedId,
  activeTool,
  zoom,
  snapToGrid,
  showAlignmentGuides,
  snapToGuides,
  formValues,
  marqueeRect,
  marqueeAnalysis,
  bgTolerance,
  onSelectElement,
  onCreateElement,
  onPreviewUpdateElement,
  onCommitHistorySnapshot,
  onPickTextSpanStyle,
  onToggleCheckboxField,
  onMarqueeChange,
  onBgToleranceChange,
  onCutAndMoveMarquee,
  onCopyMarquee,
  onDeleteMarquee,
  onConvertMarqueeToText,
}) => {
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<InteractionState>({ mode: 'none' });
  const [activeMode, setActiveMode] = useState<InteractionState['mode']>('none');
  const [creatingBox, setCreatingBox] = useState<{
    tool: 'whiteout' | 'text' | 'formField' | 'cutout';
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [hoveredSpan, setHoveredSpan] = useState<TextSpanInfo | null>(null);
  const [activeGuides, setActiveGuides] = useState<{
    vertical: { x: number; y1: number; y2: number }[];
    horizontal: { y: number; x1: number; x2: number }[];
  }>({ vertical: [], horizontal: [] });

  const pageElements = elements.filter((el) => el.pageIndex === page.pageIndex);
  const selectedElement = pageElements.find((el) => el.id === selectedId) || null;

  const snap = (val: number) =>
    snapToGrid ? Math.round(val / 4) * 4 : val;

  const formatPt = (v: number) => {
    const rounded = Math.round(v * 10) / 10;
    return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
  };

  const evaluateAlignment = (
    box: { x: number; y: number; width: number; height: number },
    excludeId: string
  ) => {
    const threshold = snapToGuides ? 4 : 2.5;
    const refs: { x: number; y: number; width: number; height: number }[] = [];

    for (const span of page.textSpans) {
      refs.push({
        x: span.x,
        y: span.y,
        width: span.width,
        height: span.height,
      });
    }
    for (const el of pageElements) {
      if (el.id === excludeId || !el.visible) continue;
      refs.push({
        x: el.x,
        y: el.y,
        width: el.width,
        height: el.height,
      });
    }

    let bestDx = threshold + 1;
    let snapDeltaX = 0;
    let bestDy = threshold + 1;
    let snapDeltaY = 0;

    const vMatches: { x: number; y1: number; y2: number; dist: number }[] = [];
    const hMatches: { y: number; x1: number; x2: number; dist: number }[] = [];

    const boxLeft = box.x;
    const boxCenterX = box.x + box.width / 2;
    const boxRight = box.x + box.width;
    const boxTop = box.y;
    const boxCenterY = box.y + box.height / 2;
    const boxBottom = box.y + box.height;

    for (const r of refs) {
      const refLeft = r.x;
      const refCenterX = r.x + r.width / 2;
      const refRight = r.x + r.width;
      const refTop = r.y;
      const refCenterY = r.y + r.height / 2;
      const refBottom = r.y + r.height;

      const xPairs: [number, number][] = [
        [boxLeft, refLeft],
        [boxLeft, refRight],
        [boxCenterX, refCenterX],
        [boxRight, refRight],
        [boxRight, refLeft],
      ];

      for (const [bVal, rVal] of xPairs) {
        const diff = rVal - bVal;
        const abs = Math.abs(diff);
        if (abs <= threshold) {
          vMatches.push({
            x: rVal,
            y1: Math.min(boxTop, refTop),
            y2: Math.max(boxBottom, refBottom),
            dist: abs,
          });
          if (abs < bestDx) {
            bestDx = abs;
            snapDeltaX = diff;
          }
        }
      }

      const yPairs: [number, number][] = [
        [boxTop, refTop],
        [boxTop, refBottom],
        [boxCenterY, refCenterY],
        [boxBottom, refBottom],
        [boxBottom, refTop],
      ];

      for (const [bVal, rVal] of yPairs) {
        const diff = rVal - bVal;
        const abs = Math.abs(diff);
        if (abs <= threshold) {
          hMatches.push({
            y: rVal,
            x1: Math.min(boxLeft, refLeft),
            x2: Math.max(boxRight, refRight),
            dist: abs,
          });
          if (abs < bestDy) {
            bestDy = abs;
            snapDeltaY = diff;
          }
        }
      }
    }

    const snappedX =
      snapToGuides && bestDx <= threshold ? box.x + snapDeltaX : box.x;
    const snappedY =
      snapToGuides && bestDy <= threshold ? box.y + snapDeltaY : box.y;

    // Deduplicate visual guide lines at the active positions
    const finalV: { x: number; y1: number; y2: number }[] = [];
    const seenX = new Set<string>();
    for (const m of vMatches.sort((a, b) => a.dist - b.dist)) {
      const k = m.x.toFixed(1);
      if (!seenX.has(k) && finalV.length < 4) {
        seenX.add(k);
        finalV.push({ x: m.x, y1: m.y1, y2: m.y2 });
      }
    }

    const finalH: { y: number; x1: number; x2: number }[] = [];
    const seenY = new Set<string>();
    for (const m of hMatches.sort((a, b) => a.dist - b.dist)) {
      const k = m.y.toFixed(1);
      if (!seenY.has(k) && finalH.length < 4) {
        seenY.add(k);
        finalH.push({ y: m.y, x1: m.x1, x2: m.x2 });
      }
    }

    return { snappedX, snappedY, vertical: finalV, horizontal: finalH };
  };

  const getPointerPt = (clientX: number, clientY: number) => {
    const rect = pageContainerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(page.widthPt, (clientX - rect.left) / zoom)),
      y: Math.max(0, Math.min(page.heightPt, (clientY - rect.top) / zoom)),
    };
  };

  const latestRef = useRef({
    page,
    pageElements,
    zoom,
    snapToGrid,
    showAlignmentGuides,
    snapToGuides,
    onCreateElement,
    onPreviewUpdateElement,
    onCommitHistorySnapshot,
    onMarqueeChange,
    evaluateAlignment,
  });
  latestRef.current = {
    page,
    pageElements,
    zoom,
    snapToGrid,
    showAlignmentGuides,
    snapToGuides,
    onCreateElement,
    onPreviewUpdateElement,
    onCommitHistorySnapshot,
    onMarqueeChange,
    evaluateAlignment,
  };

  useEffect(() => {
    if (activeMode === 'none') return;

    const getPt = (clientX: number, clientY: number) => {
      const rect = pageContainerRef.current?.getBoundingClientRect();
      const { page: curPage, zoom: curZoom } = latestRef.current;
      if (!rect) return { x: 0, y: 0 };
      return {
        x: Math.max(0, Math.min(curPage.widthPt, (clientX - rect.left) / curZoom)),
        y: Math.max(0, Math.min(curPage.heightPt, (clientY - rect.top) / curZoom)),
      };
    };

    const snapVal = (val: number) =>
      latestRef.current.snapToGrid ? Math.round(val / 4) * 4 : val;

    const handlePointerMove = (e: PointerEvent) => {
      const cur = interactionRef.current;
      if (cur.mode === 'none') return;

      const {
        page: curPage,
        showAlignmentGuides: showGuides,
        snapToGuides: doSnapGuides,
        onPreviewUpdateElement: previewUpdate,
        evaluateAlignment: evalAlign,
      } = latestRef.current;

      const pt = getPt(e.clientX, e.clientY);

      if (cur.mode === 'creating') {
        cur.curX = pt.x;
        cur.curY = pt.y;
        setCreatingBox({
          tool: cur.tool,
          startX: cur.startX,
          startY: cur.startY,
          curX: pt.x,
          curY: pt.y,
        });
      } else if (cur.mode === 'moving') {
        const dx = pt.x - cur.startPointerX;
        const dy = pt.y - cur.startPointerY;
        if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
          cur.moved = true;
        }
        const maxX = Math.max(0, curPage.widthPt - cur.origW);
        const maxY = Math.max(0, curPage.heightPt - cur.origH);
        let nextX = Math.max(0, Math.min(maxX, snapVal(cur.origX + dx)));
        let nextY = Math.max(0, Math.min(maxY, snapVal(cur.origY + dy)));

        if (showGuides || doSnapGuides) {
          const guides = evalAlign(
            {
              x: nextX,
              y: nextY,
              width: cur.origW,
              height: cur.origH,
            },
            cur.id
          );
          if (doSnapGuides) {
            nextX = Math.max(0, Math.min(maxX, guides.snappedX));
            nextY = Math.max(0, Math.min(maxY, guides.snappedY));
          }
          if (showGuides) {
            setActiveGuides({
              vertical: guides.vertical,
              horizontal: guides.horizontal,
            });
          } else {
            setActiveGuides({ vertical: [], horizontal: [] });
          }
        } else {
          setActiveGuides({ vertical: [], horizontal: [] });
        }

        previewUpdate(cur.id, { x: nextX, y: nextY });
      } else if (cur.mode === 'resizing') {
        const dx = pt.x - cur.startPointerX;
        const dy = pt.y - cur.startPointerY;
        if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
          cur.resized = true;
        }
        const minSize = cur.elType === 'whiteout' ? 2 : 8;

        let newX = cur.origX;
        let newY = cur.origY;
        let newW = cur.origW;
        let newH = cur.origH;

        const h = cur.handle;
        const rightEdge = cur.origX + cur.origW;
        const bottomEdge = cur.origY + cur.origH;

        if (h.includes('e')) {
          newW = Math.min(
            curPage.widthPt - cur.origX,
            Math.max(minSize, snapVal(cur.origW + dx))
          );
        }
        if (h.includes('w')) {
          const proposedX = snapVal(cur.origX + dx);
          newX = Math.max(0, Math.min(rightEdge - minSize, proposedX));
          newW = rightEdge - newX;
        }
        if (h.includes('s')) {
          newH = Math.min(
            curPage.heightPt - cur.origY,
            Math.max(minSize, snapVal(cur.origH + dy))
          );
        }
        if (h.includes('n')) {
          const proposedY = snapVal(cur.origY + dy);
          newY = Math.max(0, Math.min(bottomEdge - minSize, proposedY));
          newH = bottomEdge - newY;
        }

        if (cur.lockAspect && h.length === 2) {
          const targetH = Math.max(minSize, newW / cur.aspectRatio);
          if (h.includes('n')) {
            const clampedH = Math.min(bottomEdge, targetH);
            newH = clampedH;
            newY = bottomEdge - clampedH;
            newW = clampedH * cur.aspectRatio;
            if (h.includes('w')) {
              newX = Math.max(0, rightEdge - newW);
            }
          } else {
            const maxH = curPage.heightPt - newY;
            newH = Math.min(maxH, targetH);
            newW = newH * cur.aspectRatio;
            if (h.includes('w')) {
              newX = Math.max(0, rightEdge - newW);
            }
          }
        }

        previewUpdate(cur.id, {
          x: newX,
          y: newY,
          width: newW,
          height: newH,
        });
      }
    };

    const finishInteraction = () => {
      const cur = interactionRef.current;
      const {
        page: curPage,
        onCreateElement: createEl,
        onCommitHistorySnapshot: commitSnap,
        onMarqueeChange: marqueeChange,
      } = latestRef.current;

      if (cur.mode === 'creating') {
        const x = snapVal(Math.min(cur.startX, cur.curX));
        const y = snapVal(Math.min(cur.startY, cur.curY));
        const w = Math.abs(cur.curX - cur.startX);
        const h = Math.abs(cur.curY - cur.startY);

        if (cur.tool === 'cutout') {
          if (w >= 8 && h >= 8) {
            marqueeChange({
              x,
              y,
              width: Math.max(10, snapVal(w)),
              height: Math.max(10, snapVal(h)),
            });
          } else {
            marqueeChange(null);
          }
        } else if (cur.tool === 'whiteout' && w < 4 && h < 4) {
          const defW = 90;
          const defH = 14;
          createEl('whiteout', {
            x: Math.min(curPage.widthPt - defW, Math.max(0, snapVal(cur.startX))),
            y: Math.min(curPage.heightPt - defH, Math.max(0, snapVal(cur.startY))),
            width: defW,
            height: defH,
          });
        } else if (cur.tool !== 'whiteout' && w < 10 && h < 10) {
          const defW = 180;
          const defH = cur.tool === 'text' ? 36 : 24;
          createEl(cur.tool, {
            x: Math.min(curPage.widthPt - defW, Math.max(0, snapVal(cur.startX))),
            y: Math.min(curPage.heightPt - defH, Math.max(0, snapVal(cur.startY))),
            width: defW,
            height: defH,
          });
        } else {
          const minW = cur.tool === 'whiteout' ? 3 : 16;
          const minH = cur.tool === 'whiteout' ? 3 : 14;
          createEl(cur.tool, {
            x,
            y,
            width: Math.max(minW, snapVal(w)),
            height: Math.max(minH, snapVal(h)),
          });
        }
      } else if (
        (cur.mode === 'moving' && cur.moved) ||
        (cur.mode === 'resizing' && cur.resized)
      ) {
        commitSnap();
      }

      interactionRef.current = { mode: 'none' };
      setCreatingBox(null);
      setActiveGuides({ vertical: [], horizontal: [] });
      setActiveMode('none');
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishInteraction);
    window.addEventListener('pointercancel', finishInteraction);
    window.addEventListener('blur', finishInteraction);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishInteraction);
      window.removeEventListener('pointercancel', finishInteraction);
      window.removeEventListener('blur', finishInteraction);
    };
  }, [activeMode]);

  useEffect(() => {
    if (editingTextId && editingTextId !== selectedId) {
      setEditingTextId(null);
    }
  }, [selectedId, editingTextId]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setEditingTextId(null);

    if (activeTool === 'eyedropper') return;

    if (
      activeTool === 'whiteout' ||
      activeTool === 'text' ||
      activeTool === 'formField' ||
      activeTool === 'cutout'
    ) {
      if (activeTool === 'cutout' && marqueeRect) {
        onMarqueeChange(null);
      }
      const pt = getPointerPt(e.clientX, e.clientY);
      const next: InteractionState = {
        mode: 'creating',
        tool: activeTool,
        startX: pt.x,
        startY: pt.y,
        curX: pt.x,
        curY: pt.y,
      };
      interactionRef.current = next;
      setCreatingBox({
        tool: activeTool,
        startX: pt.x,
        startY: pt.y,
        curX: pt.x,
        curY: pt.y,
      });
      setActiveMode('creating');
      return;
    }

    onSelectElement(null);
  };

  const startResize = (
    e: React.PointerEvent,
    el: PageElement,
    handle: ResizeHandle
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (el.locked) return;
    const pt = getPointerPt(e.clientX, e.clientY);
    interactionRef.current = {
      mode: 'resizing',
      id: el.id,
      elType: el.type,
      handle,
      startPointerX: pt.x,
      startPointerY: pt.y,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      lockAspect: el.type === 'image' ? el.lockAspectRatio : false,
      aspectRatio: el.type === 'image' ? el.aspectRatio : el.width / el.height,
      resized: false,
    };
    setActiveMode('resizing');
  };

  const renderResizeHandles = (el: PageElement) => {
    if (el.locked) return null;
    const screenW = el.width * zoom;
    const screenH = el.height * zoom;
    const isNarrow = screenW < 28;
    const isShort = screenH < 24;

    const allHandles: { id: ResizeHandle; cls: string; cursor: string }[] = [
      {
        id: 'nw',
        cls: isNarrow || isShort ? '-top-2.5 -left-2.5' : '-top-1.5 -left-1.5',
        cursor: 'nwse-resize',
      },
      {
        id: 'n',
        cls: `${isShort ? '-top-2.5' : '-top-1.5'} left-1/2 -translate-x-1/2`,
        cursor: 'ns-resize',
      },
      {
        id: 'ne',
        cls: isNarrow || isShort ? '-top-2.5 -right-2.5' : '-top-1.5 -right-1.5',
        cursor: 'nesw-resize',
      },
      {
        id: 'e',
        cls: `top-1/2 ${isNarrow ? '-right-2.5' : '-right-1.5'} -translate-y-1/2`,
        cursor: 'ew-resize',
      },
      {
        id: 'se',
        cls: isNarrow || isShort ? '-bottom-2.5 -right-2.5' : '-bottom-1.5 -right-1.5',
        cursor: 'nwse-resize',
      },
      {
        id: 's',
        cls: `${isShort ? '-bottom-2.5' : '-bottom-1.5'} left-1/2 -translate-x-1/2`,
        cursor: 'ns-resize',
      },
      {
        id: 'sw',
        cls: isNarrow || isShort ? '-bottom-2.5 -left-2.5' : '-bottom-1.5 -left-1.5',
        cursor: 'nesw-resize',
      },
      {
        id: 'w',
        cls: `top-1/2 ${isNarrow ? '-left-2.5' : '-left-1.5'} -translate-y-1/2`,
        cursor: 'ew-resize',
      },
    ];

    return allHandles.map((h) => (
      <div
        key={h.id}
        onPointerDown={(e) => startResize(e, el, h.id)}
        style={{ cursor: h.cursor }}
        className={`absolute w-3.5 h-3.5 flex items-center justify-center z-50 pointer-events-auto touch-none ${h.cls}`}
      >
        <span className="w-2 h-2 bg-white border-[1.5px] border-blue-600 rounded-[1.5px] shadow-xs pointer-events-none" />
      </div>
    ));
  };

  const canvasCursor =
    activeTool === 'eyedropper' ||
    activeTool === 'cutout' ||
    activeTool === 'whiteout' ||
    activeTool === 'text' ||
    activeTool === 'formField'
      ? 'crosshair'
      : 'default';

  return (
    <main className="flex-1 overflow-auto bg-[#E4E9F0] p-8 flex justify-center items-start">
      <div
        ref={pageContainerRef}
        onPointerDown={handleCanvasPointerDown}
        style={{
          width: page.widthPt * zoom,
          height: page.heightPt * zoom,
          cursor: canvasCursor,
        }}
        className="relative bg-white shadow-[0_8px_30px_rgba(15,23,42,0.12)] ring-1 ring-slate-300/80 shrink-0 select-none"
      >
        {/* Base PDF Page Image */}
        <img
          src={page.imageDataUrl}
          alt={`PDF Page ${page.pageIndex + 1}`}
          draggable={false}
          className="w-full h-full block pointer-events-none select-none"
        />

        {/* Optional 8pt Precision Grid */}
        {snapToGrid && (
          <div
            className="absolute inset-0 pointer-events-none opacity-25"
            style={{
              backgroundImage:
                'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
              backgroundSize: `${16 * zoom}px ${16 * zoom}px`,
            }}
          />
        )}

        {/* Visual Alignment Guidelines (non-snapping by default) */}
        {showAlignmentGuides && (
          <div className="absolute inset-0 pointer-events-none z-50">
            {activeGuides.vertical.map((g, idx) => (
              <div
                key={`vg-${idx}`}
                style={{
                  left: g.x * zoom,
                  top: g.y1 * zoom,
                  height: Math.max(12, (g.y2 - g.y1) * zoom),
                }}
                className="absolute w-px border-l border-dashed border-rose-500/90"
              />
            ))}
            {activeGuides.horizontal.map((g, idx) => (
              <div
                key={`hg-${idx}`}
                style={{
                  top: g.y * zoom,
                  left: g.x1 * zoom,
                  width: Math.max(12, (g.x2 - g.x1) * zoom),
                }}
                className="absolute h-px border-t border-dashed border-rose-500/90"
              />
            ))}
          </div>
        )}

        {/* Layer Elements in exact Z-order (index 0 at bottom -> last on top) */}
        {pageElements.map((el, idx) => {
          if (!el.visible) return null;
          const isSelected = el.id === selectedId;
          const isEditingThisText = el.type === 'text' && editingTextId === el.id;

          return (
            <div
              key={el.id}
              style={{
                left: el.x * zoom,
                top: el.y * zoom,
                width: el.width * zoom,
                height: el.height * zoom,
                zIndex: idx + 1,
              }}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                if (activeTool === 'eyedropper' || activeTool === 'cutout') return;
                e.stopPropagation();
                onSelectElement(el.id);

                if (el.locked || isEditingThisText) return;
                const pt = getPointerPt(e.clientX, e.clientY);
                interactionRef.current = {
                  mode: 'moving',
                  id: el.id,
                  startPointerX: pt.x,
                  startPointerY: pt.y,
                  origX: el.x,
                  origY: el.y,
                  origW: el.width,
                  origH: el.height,
                  moved: false,
                };
                setActiveMode('moving');
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (el.locked || activeTool === 'cutout') return;
                if (el.type === 'text') {
                  setEditingTextId(el.id);
                } else if (el.type === 'formField' && el.fieldType === 'checkbox') {
                  const cur = formValues[el.fieldKey] ?? el.defaultValue;
                  onToggleCheckboxField(el.fieldKey, cur);
                }
              }}
              className={`absolute group touch-none ${
                el.locked
                  ? ''
                  : isEditingThisText
                    ? 'cursor-text'
                    : activeTool === 'eyedropper' || activeTool === 'cutout'
                      ? ''
                      : 'cursor-move'
              } ${
                isSelected
                  ? 'ring-2 ring-blue-600'
                  : 'hover:ring-1 hover:ring-blue-400/70'
              }`}
            >
              {/* Whiteout Element */}
              {el.type === 'whiteout' && (
                <div
                  className="w-full h-full relative"
                  style={{
                    backgroundColor: el.fillColor,
                    opacity: el.opacity ?? 1,
                    border: el.borderWidth
                      ? `${el.borderWidth * zoom}px solid ${el.borderColor || '#cbd5e1'}`
                      : undefined,
                  }}
                >
                  <div
                    className={`absolute inset-0 pointer-events-none border border-dashed ${
                      isSelected
                        ? 'border-blue-500/70'
                        : 'border-slate-300/60 opacity-0 group-hover:opacity-100'
                    }`}
                  />
                </div>
              )}

              {/* Text Element */}
              {el.type === 'text' && (
                <div
                  className="w-full h-full overflow-hidden"
                  style={{
                    backgroundColor: el.backgroundColor || 'transparent',
                    padding: `${3 * zoom}px ${4 * zoom}px`,
                    fontFamily: getCssFontFamily(el.fontFamily),
                    fontSize: `${el.fontSize * zoom}px`,
                    fontWeight: el.bold ? 700 : 400,
                    fontStyle: el.italic ? 'italic' : 'normal',
                    color: el.color,
                    textAlign: el.align,
                    lineHeight: 1.25,
                  }}
                >
                  {isEditingThisText ? (
                    <textarea
                      autoFocus
                      value={el.text}
                      onChange={(e) =>
                        onPreviewUpdateElement(el.id, { text: e.target.value })
                      }
                      onBlur={() => {
                        setEditingTextId(null);
                        onCommitHistorySnapshot();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setEditingTextId(null);
                          onCommitHistorySnapshot();
                        }
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                      style={{
                        fontFamily: getCssFontFamily(el.fontFamily),
                        fontSize: `${el.fontSize * zoom}px`,
                        fontWeight: el.bold ? 700 : 400,
                        fontStyle: el.italic ? 'italic' : 'normal',
                        color: el.color,
                        textAlign: el.align,
                        lineHeight: 1.25,
                      }}
                      className="w-full h-full bg-transparent resize-none border-none outline-none p-0 m-0"
                    />
                  ) : (
                    <div className="w-full h-full whitespace-pre-wrap break-words">
                      {el.text || (
                        <span className="text-slate-400 italic">Double-click to type</span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Image / Cutout Element */}
              {el.type === 'image' && (
                <img
                  src={el.dataUrl}
                  alt={el.name}
                  draggable={false}
                  style={{ opacity: el.opacity ?? 1 }}
                  className="w-full h-full object-fill block pointer-events-none select-none"
                />
              )}

              {/* Form Field Element */}
              {el.type === 'formField' && (() => {
                const currentVal = formValues[el.fieldKey] ?? el.defaultValue;
                const hasVal = currentVal && currentVal.trim().length > 0;
                const isChecked =
                  currentVal === 'true' || currentVal === 'yes' || currentVal === '1';

                if (el.fieldType === 'checkbox') {
                  return (
                    <div
                      title="Double-click to toggle checkbox; drag to move or resize"
                      className="w-full h-full flex items-center justify-center bg-blue-50/40 border border-dashed border-amber-500/80"
                    >
                      {isChecked && (
                        <Check
                          className="w-[80%] h-[80%]"
                          style={{ color: el.color }}
                          strokeWidth={3}
                        />
                      )}
                    </div>
                  );
                }

                const paddingY = Math.max(
                  0.5,
                  Math.min(3, (el.height - el.fontSize * 0.9) / 2)
                );

                return (
                  <div
                    className={`w-full h-full overflow-hidden flex items-start ${
                      hasVal
                        ? 'bg-blue-50/20 border border-dashed border-blue-400/70'
                        : 'bg-amber-50/55 border border-dashed border-amber-500/80'
                    }`}
                    style={{
                      padding: `${paddingY * zoom}px ${4 * zoom}px`,
                      fontFamily: getCssFontFamily(el.fontFamily),
                      fontSize: `${el.fontSize * zoom}px`,
                      fontWeight: el.bold ? 700 : 400,
                      fontStyle: el.italic ? 'italic' : 'normal',
                      color: hasVal ? el.color : '#b45309',
                      textAlign: el.align,
                      lineHeight: 1.25,
                    }}
                  >
                    <div className="w-full whitespace-pre-wrap break-words">
                      {hasVal
                        ? currentVal
                        : `[${el.questionLabel || el.fieldKey}]`}
                    </div>
                  </div>
                );
              })()}

            </div>
          );
        })}

        {/* Top-Level Selection Overlay (always above all layers so handles are never occluded) */}
        {selectedElement && selectedElement.visible && (
          <div
            style={{
              left: selectedElement.x * zoom,
              top: selectedElement.y * zoom,
              width: selectedElement.width * zoom,
              height: selectedElement.height * zoom,
              zIndex: 42,
            }}
            className="absolute pointer-events-none ring-2 ring-blue-600"
          >
            {selectedElement.locked ? (
              <div className="absolute -top-5 right-0 bg-amber-600 text-white text-[10px] font-medium px-1.5 py-0.5 rounded flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" />
                <span>Locked</span>
              </div>
            ) : (
              <>
                {renderResizeHandles(selectedElement)}
                <div className="absolute -bottom-6 right-0 bg-slate-900 text-white text-[10px] font-mono-tabular px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap">
                  {formatPt(selectedElement.width)}×{formatPt(selectedElement.height)} pt
                </div>
              </>
            )}
          </div>
        )}

        {/* Drag-to-Create Preview Box */}
        {creatingBox && (
          <div
            style={{
              left: Math.min(creatingBox.startX, creatingBox.curX) * zoom,
              top: Math.min(creatingBox.startY, creatingBox.curY) * zoom,
              width: Math.abs(creatingBox.curX - creatingBox.startX) * zoom,
              height: Math.abs(creatingBox.curY - creatingBox.startY) * zoom,
            }}
            className={`absolute border-2 border-dashed pointer-events-none z-50 ${
              creatingBox.tool === 'cutout'
                ? 'border-blue-600 bg-blue-500/15'
                : 'border-blue-600 bg-blue-500/10'
            }`}
          />
        )}

        {/* Active Cut / Move Marquee Box + Floating Action Bar */}
        {marqueeRect && activeTool === 'cutout' && (
          <div
            style={{
              left: marqueeRect.x * zoom,
              top: marqueeRect.y * zoom,
              width: marqueeRect.width * zoom,
              height: marqueeRect.height * zoom,
              zIndex: 45,
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.button !== 0 || !marqueeAnalysis) return;
              // Grab inside marquee to immediately cut foreground & start dragging
              const pt = getPointerPt(e.clientX, e.clientY);
              const newId = onCutAndMoveMarquee();
              if (newId) {
                interactionRef.current = {
                  mode: 'moving',
                  id: newId,
                  startPointerX: pt.x,
                  startPointerY: pt.y,
                  origX: marqueeRect.x,
                  origY: marqueeRect.y,
                  origW: marqueeRect.width,
                  origH: marqueeRect.height,
                  moved: false,
                };
                setActiveMode('moving');
              }
            }}
            className="absolute border-2 border-dashed border-blue-600 bg-blue-500/10 cursor-grab active:cursor-grabbing"
          >
            {/* Live transparent cutout preview tint */}
            {marqueeAnalysis && (
              <div className="w-full h-full relative pointer-events-none">
                <img
                  src={marqueeAnalysis.cutoutDataUrl}
                  alt="Extracted foreground preview"
                  className="w-full h-full object-fill opacity-95"
                />
              </div>
            )}

            {/* Floating Action Bar */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                top:
                  (marqueeRect.y + marqueeRect.height) * zoom + 56 > page.heightPt * zoom
                    ? undefined
                    : 'calc(100% + 8px)',
                bottom:
                  (marqueeRect.y + marqueeRect.height) * zoom + 56 > page.heightPt * zoom
                    ? 'calc(100% + 8px)'
                    : undefined,
                left: Math.min(0, page.widthPt * zoom - marqueeRect.x * zoom - 440),
              }}
              className="absolute z-50 bg-slate-900 text-white rounded-lg shadow-xl border border-slate-700 px-2 py-1.5 flex items-center gap-1 whitespace-nowrap"
            >
              <button
                type="button"
                onClick={() => onCutAndMoveMarquee()}
                disabled={!marqueeAnalysis}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded transition-colors cursor-pointer"
                title="Cut foreground (keeping background intact) so you can drag & resize it anywhere"
              >
                <Move className="w-3.5 h-3.5" />
                <span>Cut & Move</span>
              </button>

              <button
                type="button"
                onClick={onCopyMarquee}
                disabled={!marqueeAnalysis}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-100 hover:bg-slate-800 disabled:opacity-50 rounded transition-colors cursor-pointer"
                title="Copy transparent foreground & text to clipboard (Ctrl+C)"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>

              <button
                type="button"
                onClick={onDeleteMarquee}
                disabled={!marqueeAnalysis}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-300 hover:bg-red-950/70 hover:text-red-200 disabled:opacity-50 rounded transition-colors cursor-pointer"
                title="Delete selected text/images while keeping the background intact (Del)"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>

              {marqueeAnalysis?.extractedText && (
                <button
                  type="button"
                  onClick={onConvertMarqueeToText}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-amber-200 hover:bg-slate-800 rounded transition-colors cursor-pointer"
                  title="Cut original and convert detected text into an editable Text box"
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>Edit Text</span>
                </button>
              )}

              <div className="h-4 w-px bg-slate-700 mx-1" />

              <div
                className="flex items-center gap-1.5 px-1"
                title="Adjust background removal sensitivity"
              >
                <span className="text-[10px] text-slate-300">BG</span>
                <input
                  type="range"
                  min={12}
                  max={85}
                  value={bgTolerance}
                  onChange={(e) => onBgToleranceChange(Number(e.target.value))}
                  className="w-14 accent-blue-500 cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => onMarqueeChange(null)}
                className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded cursor-pointer"
                title="Cancel selection (Esc)"
                aria-label="Cancel selection"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Style Eyedropper Hit Overlay for Uploaded PDF Text */}
        {activeTool === 'eyedropper' && (
          <div className="absolute inset-0 z-40">
            {page.textSpans.map((span, idx) => {
              const isHover = hoveredSpan === span;
              return (
                <div
                  key={idx}
                  style={{
                    left: span.x * zoom,
                    top: span.y * zoom,
                    width: span.width * zoom,
                    height: span.height * zoom,
                  }}
                  onMouseEnter={() => setHoveredSpan(span)}
                  onMouseLeave={() => setHoveredSpan(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPickTextSpanStyle(span);
                    setHoveredSpan(null);
                  }}
                  className={`absolute cursor-crosshair transition-colors ${
                    isHover
                      ? 'bg-blue-500/20 ring-2 ring-blue-600'
                      : 'hover:bg-blue-400/15'
                  }`}
                />
              );
            })}

            {hoveredSpan && (
              <div
                style={{
                  left: Math.min(
                    page.widthPt * zoom - 220,
                    Math.max(8, hoveredSpan.x * zoom)
                  ),
                  top: Math.max(8, hoveredSpan.y * zoom - 34),
                }}
                className="absolute z-50 pointer-events-none bg-slate-900 text-white text-[11px] px-2.5 py-1 rounded-md shadow-lg flex items-center gap-2 whitespace-nowrap"
              >
                <span
                  className="w-2.5 h-2.5 rounded-xs border border-white/40"
                  style={{ backgroundColor: hoveredSpan.color }}
                />
                <span className="font-medium">
                  {formatFontFamilyName(hoveredSpan.fontFamily)}
                  {hoveredSpan.bold ? ' Bold' : ''}
                  {hoveredSpan.italic ? ' Italic' : ''}
                </span>
                <span className="font-mono-tabular text-blue-300">
                  {hoveredSpan.fontSize}pt
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
};
