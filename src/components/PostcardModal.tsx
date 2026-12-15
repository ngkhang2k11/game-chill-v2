import React, { useEffect, useState } from 'react';
import { Camera, Download, X } from 'lucide-react';
import {
  PostcardOptions,
  composePostcardCanvas,
  downloadCanvasAsPng,
} from '../engine/postcard';

interface PostcardModalProps {
  open: boolean;
  pixelSource: HTMLCanvasElement | null;
  biomeLabel: string;
  seasonLabel: string;
  timeLabel: string;
  weatherLabel: string;
  lastNpcQuote?: { text: string; author: string } | null;
  onClose: () => void;
}

export const PostcardModal: React.FC<PostcardModalProps> = ({
  open,
  pixelSource,
  biomeLabel,
  seasonLabel,
  timeLabel,
  weatherLabel,
  lastNpcQuote,
  onClose,
}) => {
  const [framed, setFramed] = useState(true);
  const [includeMeta, setIncludeMeta] = useState(true);
  const [includeQuote, setIncludeQuote] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [composedCanvas, setComposedCanvas] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open || !pixelSource) return;
    const opts: PostcardOptions = {
      framed,
      includeMeta,
      includeQuote: Boolean(includeQuote && lastNpcQuote),
      biomeLabel,
      seasonLabel,
      timeLabel,
      weatherLabel,
      quoteText: lastNpcQuote?.text,
      quoteAuthor: lastNpcQuote?.author,
    };
    const canvas = composePostcardCanvas(pixelSource, opts);
    setComposedCanvas(canvas);
    setPreviewUrl(canvas.toDataURL('image/png'));
  }, [
    open,
    pixelSource,
    framed,
    includeMeta,
    includeQuote,
    biomeLabel,
    seasonLabel,
    timeLabel,
    weatherLabel,
    lastNpcQuote,
  ]);

  if (!open) return null;

  const handleDownload = () => {
    if (!composedCanvas) return;
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCanvasAsPng(composedCanvas, `lac-buoc-rung-mo-${stamp}.png`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chụp ảnh bưu thiếp"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-white/14 bg-[#0d131d]/96 text-stone-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-amber-200" />
            <h2 className="font-display text-base font-semibold text-amber-100">
              Bưu Thiếp Rừng Mơ
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng khung chụp bưu thiếp"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {previewUrl && (
            <div className="rounded-xl border border-white/10 bg-black/40 p-2 flex items-center justify-center">
              <img
                src={previewUrl}
                alt="Bưu thiếp pixel art vừa chụp"
                className="max-h-[50vh] w-auto rounded-lg object-contain"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFramed((prev) => !prev)}
                aria-pressed={framed}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  framed
                    ? 'bg-amber-200/20 text-amber-200 border border-amber-200/35'
                    : 'bg-white/6 text-stone-300 hover:bg-white/12'
                }`}
              >
                Khung tối giản
              </button>
              <button
                type="button"
                onClick={() => setIncludeMeta((prev) => !prev)}
                aria-pressed={includeMeta}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  includeMeta
                    ? 'bg-amber-200/20 text-amber-200 border border-amber-200/35'
                    : 'bg-white/6 text-stone-300 hover:bg-white/12'
                }`}
              >
                Ghi chú miền đất
              </button>
              {lastNpcQuote && (
                <button
                  type="button"
                  onClick={() => setIncludeQuote((prev) => !prev)}
                  aria-pressed={includeQuote}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    includeQuote
                      ? 'bg-amber-200/20 text-amber-200 border border-amber-200/35'
                      : 'bg-white/6 text-stone-300 hover:bg-white/12'
                  }`}
                >
                  Kèm lời nhắn lữ khách
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleDownload}
              disabled={!composedCanvas}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-200 text-stone-950 text-xs sm:text-sm font-medium hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Tải xuống PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
