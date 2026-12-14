import React, { useEffect } from 'react';
import { MessageCircle, X } from 'lucide-react';
import {
  DialogueChoice,
  DialogueNode,
  NPC_PROFILES,
} from '../data/worldContent';
import { NpcEntity } from '../types/game';

interface DialogueOverlayProps {
  npc: NpcEntity;
  node: DialogueNode;
  onSelectChoice: (choice: DialogueChoice) => void;
  onClose: () => void;
}

export const DialogueOverlay: React.FC<DialogueOverlayProps> = ({
  npc,
  node,
  onSelectChoice,
  onClose,
}) => {
  const profile = NPC_PROFILES[npc.kind];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= node.choices.length) {
        e.preventDefault();
        onSelectChoice(node.choices[num - 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [node, onSelectChoice, onClose]);

  return (
    <section
      aria-label={`Trò chuyện với ${npc.name}`}
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 w-[560px] max-w-[calc(100vw-2rem)] rounded-xl border border-white/12 bg-[#0d131d]/90 backdrop-blur-md p-5 text-stone-100 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <MessageCircle className="h-4 w-4 text-amber-200 shrink-0" />
          <h2 className={`font-display text-base font-semibold tracking-tight truncate ${profile.accentColor}`}>
            {npc.name}
          </h2>
          <span aria-hidden="true" className="text-stone-500">·</span>
          <span className="text-xs text-stone-300 truncate">{npc.role}</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hội thoại"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-300 hover:bg-white/10 hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-3.5 text-sm sm:text-[15px] leading-relaxed text-stone-100">
        {node.text}
      </p>

      <div className="mt-4 flex flex-col gap-2">
        {node.choices.map((choice, idx) => (
          <button
            key={choice.label}
            type="button"
            onClick={() => onSelectChoice(choice)}
            className="flex items-center justify-between gap-3 w-full text-left px-4 py-2.5 min-h-10 rounded-lg bg-white/6 hover:bg-amber-200/18 hover:text-amber-100 border border-white/8 hover:border-amber-200/30 text-xs sm:text-sm text-stone-200 transition-colors cursor-pointer"
          >
            <span>{choice.label}</span>
            <span className="font-mono-tabular text-[11px] text-stone-400 shrink-0">
              {idx + 1}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};
