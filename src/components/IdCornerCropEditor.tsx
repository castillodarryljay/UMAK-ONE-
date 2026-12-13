import React, { useRef, useState } from 'react';
import { ArrowsOut, Check, MagicWand } from '@phosphor-icons/react';
import type { CardQuad, Point2D } from '../lib/virtualIdScanner';

interface IdCornerCropEditorProps {
  rawSourceDataUrl: string;
  rawSourceAspect: number;
  quad: CardQuad;
  autoDetectedQuad: CardQuad;
  onChangeQuad: (next: CardQuad) => void;
  onApply: (finalQuad: CardQuad) => void;
  onResetFull: () => void;
}

type CornerKey = keyof CardQuad;
const CORNER_KEYS: CornerKey[] = ['tl', 'tr', 'br', 'bl'];
const CORNER_LABELS: Record<CornerKey, string> = {
  tl: 'Top-left ID corner handle',
  tr: 'Top-right ID corner handle',
  br: 'Bottom-right ID corner handle',
  bl: 'Bottom-left ID corner handle',
};

function clamp01(v: number): number {
  return Math.max(0.005, Math.min(0.995, v));
}

export const IdCornerCropEditor: React.FC<IdCornerCropEditorProps> = ({
  rawSourceDataUrl,
  rawSourceAspect,
  quad,
  autoDetectedQuad,
  onChangeQuad,
  onApply,
  onResetFull,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeCorner, setActiveCorner] = useState<CornerKey | null>(null);

  const getNormalizedPoint = (clientX: number, clientY: number): Point2D | null => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: clamp01((clientX - rect.left) / rect.width),
      y: clamp01((clientY - rect.top) / rect.height),
    };
  };

  const handleCornerPointerDown = (key: CornerKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveCorner(key);
  };

  const handleCornerPointerMove = (key: CornerKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activeCorner !== key) return;
    e.preventDefault();
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;
    onChangeQuad({
      ...quad,
      [key]: pt,
    });
  };

  const handleCornerPointerUp = (key: CornerKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activeCorner !== key) return;
    e.preventDefault();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    setActiveCorner(null);
  };

  // Compute safe container aspect so tall or wide raw photos stay comfortable inside the bottom sheet
  const safeAspect = Number.isFinite(rawSourceAspect) && rawSourceAspect > 0.25 && rawSourceAspect < 4
    ? rawSourceAspect
    : 0.75;

  const polyPoints = `${quad.tl.x * 100},${quad.tl.y * 100} ${quad.tr.x * 100},${quad.tr.y * 100} ${quad.br.x * 100},${quad.br.y * 100} ${quad.bl.x * 100},${quad.bl.y * 100}`;
  const maskPath = `M0,0 H100 V100 H0 Z M${quad.tl.x * 100},${quad.tl.y * 100} L${quad.tr.x * 100},${quad.tr.y * 100} L${quad.br.x * 100},${quad.br.y * 100} L${quad.bl.x * 100},${quad.bl.y * 100} Z`;

  return (
    <div
      data-testid="id-corner-crop-editor"
      className="rounded-2xl bg-[#071433] border border-slate-700/80 p-3 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <p className="font-bold text-white">Drag the 4 corners onto your School ID edges</p>
        <span className="rounded-lg bg-[#FACC15]/20 px-2 py-0.5 text-[10px] font-bold text-[#FEF08A] shrink-0">
          Auto-Straightens
        </span>
      </div>

      {/* Raw photo canvas with SVG overlay and 4 touch-friendly corner handles */}
      <div className="flex justify-center">
        <div
          ref={containerRef}
          style={{ aspectRatio: String(safeAspect) }}
          className="relative w-full max-h-[340px] max-w-[300px] select-none overflow-visible rounded-xl bg-black touch-none"
        >
          <img
            src={rawSourceDataUrl}
            alt="Original School ID photo for corner adjustment"
            draggable={false}
            className="h-full w-full rounded-xl object-fill pointer-events-none select-none"
          />

          {/* Dimmed outside mask & golden quadrilateral edges */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full rounded-xl"
            aria-hidden="true"
          >
            <path d={maskPath} fill="rgba(5, 11, 26, 0.58)" fillRule="evenodd" />
            <polygon
              points={polyPoints}
              fill="rgba(250, 204, 21, 0.06)"
              stroke="#FACC15"
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* 4 Large Touch-Friendly Draggable Corner Handles */}
          {CORNER_KEYS.map((key) => {
            const pt = quad[key];
            const isDragging = activeCorner === key;
            return (
              <button
                key={key}
                type="button"
                aria-label={CORNER_LABELS[key]}
                onPointerDown={handleCornerPointerDown(key)}
                onPointerMove={handleCornerPointerMove(key)}
                onPointerUp={handleCornerPointerUp(key)}
                onPointerCancel={handleCornerPointerUp(key)}
                style={{
                  left: `${pt.x * 100}%`,
                  top: `${pt.y * 100}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full touch-none cursor-grab active:cursor-grabbing focus:outline-none ${
                  isDragging ? 'z-30' : 'z-20'
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full border-2 shadow-md transition-transform ${
                    isDragging
                      ? 'scale-125 bg-[#FACC15] border-white ring-4 ring-[#FACC15]/35'
                      : 'bg-[#1D4ED8] border-white ring-2 ring-[#FACC15]'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Reset & Apply Crop Bar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChangeQuad(autoDetectedQuad)}
          className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] font-bold text-blue-100 hover:bg-white/18 active:scale-[0.97] transition cursor-pointer"
        >
          <MagicWand className="h-3.5 w-3.5 text-[#FACC15]" weight="duotone" aria-hidden="true" />
          <span>Auto</span>
        </button>
        <button
          type="button"
          onClick={onResetFull}
          className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] font-bold text-blue-100 hover:bg-white/18 active:scale-[0.97] transition cursor-pointer"
        >
          <ArrowsOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
          <span>Full Frame</span>
        </button>
        <button
          type="button"
          onClick={() => onApply(quad)}
          className="flex-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-3 text-xs font-extrabold text-[#0B1F4B] hover:bg-[#FEF08A] active:scale-[0.97] transition cursor-pointer"
        >
          <Check className="h-4 w-4" weight="bold" aria-hidden="true" />
          <span>Apply Corner Crop</span>
        </button>
      </div>
    </div>
  );
};
