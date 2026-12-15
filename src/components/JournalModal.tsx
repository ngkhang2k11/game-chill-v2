import React, { useEffect, useState } from 'react';
import { BookOpen, Flame, Send, Sparkles, X } from 'lucide-react';
import {
  JOURNAL_CATALOG,
  JournalCategory,
  JournalState,
  getDiscoveryStats,
} from '../engine/journal';

interface JournalModalProps {
  open: boolean;
  initialTab?: 'entries' | 'wishes';
  journal: JournalState;
  onClose: () => void;
  onLaunchSkyLantern: (message: string) => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | JournalCategory; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'creature', label: 'Sinh vật' },
  { id: 'flora', label: 'Hoa & Cổ thụ' },
  { id: 'npc', label: 'Lữ khách' },
  { id: 'biome', label: 'Miền đất' },
];

const RARITY_LABELS: Record<string, { text: string; cls: string }> = {
  uncommon: { text: 'Ít gặp', cls: 'text-emerald-300 bg-emerald-400/10 border-emerald-300/25' },
  rare: { text: 'Quý hiếm', cls: 'text-sky-300 bg-sky-400/10 border-sky-300/25' },
  mythic: { text: 'Huyền bí', cls: 'text-amber-200 bg-amber-300/15 border-amber-300/35' },
};

export const JournalModal: React.FC<JournalModalProps> = ({
  open,
  initialTab = 'entries',
  journal,
  onClose,
  onLaunchSkyLantern,
}) => {
  const [activeTab, setActiveTab] = useState<'entries' | 'wishes'>(initialTab);
  const [category, setCategory] = useState<'all' | JournalCategory>('all');
  const [wishText, setWishText] = useState('');
  const [sentFlash, setSentFlash] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const stats = getDiscoveryStats(journal);
  const discoveredSet = new Set(journal.discoveredIds);

  const visibleEntries = JOURNAL_CATALOG.filter(
    (item) => category === 'all' || item.category === category
  );

  const handleSubmitWish = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = wishText.trim();
    if (!trimmed) return;
    onLaunchSkyLantern(trimmed);
    setWishText('');
    setSentFlash(true);
    window.setTimeout(() => setSentFlash(false), 2600);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nhật ký Khu Rừng và Thả Đèn Tâm Sự"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60"
    >
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-2xl border border-white/14 bg-[#0d131d]/96 text-stone-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-amber-200" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-amber-100 leading-tight">
                Nhật Ký Rừng Mơ
              </h2>
              <p className="text-xs text-slate-400">
                Đã ghi lại {stats.discovered}/{stats.total} điều kỳ diệu dọc lối mòn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng nhật ký"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 pb-2 border-b border-white/8">
          <button
            type="button"
            onClick={() => setActiveTab('entries')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'entries'
                ? 'bg-amber-200 text-stone-950'
                : 'bg-white/6 text-stone-300 hover:bg-white/12'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Bộ sưu tập ({stats.discovered}/{stats.total})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('wishes')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'wishes'
                ? 'bg-amber-200 text-stone-950'
                : 'bg-white/6 text-stone-300 hover:bg-white/12'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Thả Đèn Tâm Sự ({journal.wishes.length})</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'entries' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_TABS.map((tab) => {
                  const active = category === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCategory(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-200/20 text-emerald-200 border border-emerald-300/35'
                          : 'bg-white/5 text-stone-300 hover:bg-white/10'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleEntries.map((entry) => {
                  const unlocked = discoveredSet.has(entry.id);
                  const badge = entry.rarity ? RARITY_LABELS[entry.rarity] : null;
                  return (
                    <div
                      key={entry.id}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        unlocked
                          ? 'border-white/12 bg-white/[0.04]'
                          : 'border-white/6 bg-black/25 opacity-60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="inline-block h-3.5 w-3.5 rounded-sm shrink-0 border border-white/20"
                            style={{
                              backgroundColor: unlocked ? entry.swatch : '#1e293b',
                            }}
                          />
                          <h3 className="text-sm font-medium text-stone-100">
                            {unlocked ? entry.name : '???'}
                          </h3>
                        </div>
                        {unlocked && badge && (
                          <span
                            className={`px-1.5 py-0.5 text-[10px] rounded border whitespace-nowrap ${badge.cls}`}
                          >
                            {badge.text}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-300">
                        {unlocked
                          ? entry.note
                          : 'Hãy bước tiếp qua những miền sương để bắt gặp dấu vết này.'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <form onSubmit={handleSubmitWish} className="space-y-3">
                <label
                  htmlFor="sky-wish-input"
                  className="block text-xs font-medium text-stone-300"
                >
                  Gửi một lời nhắn nhẹ vào chiếc đèn trời bay lên giữa màn đêm
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="sky-wish-input"
                    type="text"
                    maxLength={120}
                    value={wishText}
                    onChange={(e) => setWishText(e.target.value)}
                    placeholder="Ví dụ: Mong ngày mai lòng sẽ nhẹ hơn một chút..."
                    className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-stone-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-200/60"
                  />
                  <button
                    type="submit"
                    disabled={!wishText.trim()}
                    className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-200 text-stone-950 text-xs sm:text-sm font-medium hover:bg-amber-100 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Thả đèn trời</span>
                  </button>
                </div>
                {sentFlash && (
                  <p className="text-xs text-amber-200">
                    Ngọn đèn mang tâm sự của bạn đang bay lên bầu trời...
                  </p>
                )}
              </form>

              <div className="pt-2 border-t border-white/10">
                <h3 className="text-xs font-medium text-stone-400 mb-2.5">
                  Những ngọn đèn đã thả ({journal.wishes.length})
                </h3>
                {journal.wishes.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">
                    Chưa có ngọn đèn nào được gửi lên bầu trời.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {journal.wishes.map((w) => (
                      <li
                        key={w.id}
                        className="rounded-xl border border-amber-200/15 bg-amber-200/[0.04] px-3.5 py-2.5"
                      >
                        <p className="text-sm text-amber-100/95">“{w.message}”</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          Thả tại {w.biomeLabel}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
