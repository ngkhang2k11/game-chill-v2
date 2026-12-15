import React from 'react';

interface TitleOverlayProps {
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onStart }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-gradient-to-b from-[#04070d]/75 via-[#070b14]/55 to-[#04070d]/85 px-6">
      <div className="max-w-lg text-center">
        <p className="text-xs tracking-wide text-slate-300/85 mb-3">
          Khu rừng tro lạnh · Ký ức bị lãng quên
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-stone-100 mb-4 text-balance">
          Lạc Bước Rừng Mơ
        </h1>
        <p className="text-sm sm:text-base text-slate-300/90 leading-relaxed mb-8 max-w-md mx-auto">
          Hóa thân thành tàn hồn nhỏ bé mang chút ánh sáng mong manh, lặng lẽ đi qua sương mù, mưa lạnh, những ngọn đèn tàn và lắng nghe tâm sự của những kẻ còn sót lại.
        </p>

        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="px-7 py-3 rounded-xl bg-stone-200 text-stone-950 font-medium text-sm hover:bg-white active:scale-[0.98] transition-all shadow-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          Bước vào màn sương
        </button>

        <p className="mt-6 text-xs text-slate-400/90">
          A / D để đi · E để trò chuyện &amp; tương tác · H để ẩn giao diện
        </p>
      </div>
    </div>
  );
};
