import React, { useEffect } from 'react';
import { Sparkles, X } from 'lucide-react';
import { STRUCTURE_PROFILES } from '../data/worldContent';
import { StructureEntity, StructureInteractionState } from '../types/game';

interface StructureOverlayProps {
  structure: StructureEntity;
  state: StructureInteractionState;
  feedbackNote: string | null;
  onAction: (actionId: string) => void;
  onClose: () => void;
}

export const StructureOverlay: React.FC<StructureOverlayProps> = ({
  structure,
  state,
  feedbackNote,
  onAction,
  onClose,
}) => {
  const profile = STRUCTURE_PROFILES[structure.kind];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= profile.actions.length) {
        e.preventDefault();
        onAction(profile.actions[num - 1].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profile.actions, onAction, onClose]);

  return (
    <section
      aria-label={`Tương tác với ${profile.name}`}
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 w-[540px] max-w-[calc(100vw-2rem)] rounded-xl border border-white/12 bg-[#0d131d]/90 backdrop-blur-md p-5 text-stone-100 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-4 w-4 text-emerald-200 shrink-0" />
          <h2 className="font-display text-base font-semibold tracking-tight text-emerald-100 truncate">
            {profile.name}
          </h2>
          {state.activated && (
            <>
              <span aria-hidden="true" className="text-stone-500">·</span>
              <span className="text-xs text-amber-200 shrink-0">Đang tỏa sáng</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng công trình"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-300 hover:bg-white/10 hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-3 text-xs sm:text-sm leading-relaxed text-stone-300">
        {feedbackNote ?? profile.subtitle}
      </p>

      <div className="mt-4 flex flex-col gap-2">
        {profile.actions.map((act, idx) => (
          <button
            key={act.id}
            type="button"
            onClick={() => onAction(act.id)}
            className="flex items-center justify-between gap-3 w-full text-left px-4 py-2.5 min-h-10 rounded-lg bg-white/6 hover:bg-emerald-200/18 hover:text-emerald-100 border border-white/8 hover:border-emerald-200/30 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-medium text-stone-100">
                {act.label}
              </div>
              <div className="text-[11px] text-stone-400 mt-0.5">
                {act.description}
              </div>
            </div>
            <span className="font-mono-tabular text-[11px] text-stone-400 shrink-0">
              {idx + 1}
            </span>
          </button>
        ))}

        <button
          type="button"
          onClick={onClose}
          className="mt-1 self-end px-4 py-2 text-xs font-medium text-stone-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Rời đi (Esc)
        </button>
      </div>
    </section>
  );
};
