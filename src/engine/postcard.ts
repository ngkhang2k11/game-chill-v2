export interface PostcardOptions {
  framed: boolean;
  includeMeta: boolean;
  includeQuote: boolean;
  biomeLabel: string;
  seasonLabel: string;
  timeLabel: string;
  weatherLabel: string;
  quoteText?: string;
  quoteAuthor?: string;
}

export function composePostcardCanvas(
  pixelSource: HTMLCanvasElement,
  options: PostcardOptions
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  const ctx = out.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create postcard canvas context');
  }

  const srcW = Math.max(1, pixelSource.width);
  const srcH = Math.max(1, pixelSource.height);

  // Target crisp integer-ish scale around 5x for sharp pixel art (~1210x680)
  const scale = 5;
  const artW = srcW * scale;
  const artH = srcH * scale;

  const padX = options.framed ? 48 : 0;
  const padTop = options.framed ? 42 : 0;
  const footerH = options.framed ? (options.includeQuote && options.quoteText ? 116 : 68) : 0;

  out.width = artW + padX * 2;
  out.height = artH + padTop + footerH;

  if (options.framed) {
    ctx.fillStyle = '#0c111b';
    ctx.fillRect(0, 0, out.width, out.height);

    // Subtle hairline inner mat border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX - 4, padTop - 4, artW + 8, artH + 8);
  }

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pixelSource, padX, padTop, artW, artH);

  if (options.framed) {
    const textLeft = padX;
    const textRight = out.width - padX;
    let cursorY = padTop + artH + 34;

    if (options.includeMeta) {
      ctx.fillStyle = '#fef3c7';
      ctx.font = '600 22px Fraunces, Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText('Lạc Bước Rừng Mơ', textLeft, cursorY);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '400 16px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(
        `${options.biomeLabel} · ${options.seasonLabel} · ${options.timeLabel} · ${options.weatherLabel}`,
        textRight,
        cursorY
      );
      cursorY += 32;
    }

    if (options.includeQuote && options.quoteText) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'italic 17px Fraunces, Georgia, serif';
      ctx.textAlign = 'left';
      const quote = `“${options.quoteText}”${options.quoteAuthor ? ` — ${options.quoteAuthor}` : ''}`;
      ctx.fillText(truncateText(ctx, quote, artW), textLeft, cursorY);
    }
  } else if (options.includeMeta) {
    // Minimal watermark strip in corner for unframed export
    const label = `${options.biomeLabel} · ${options.seasonLabel} · ${options.timeLabel}`;
    ctx.fillStyle = 'rgba(8, 12, 20, 0.65)';
    ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
    const metrics = ctx.measureText(label);
    const boxW = metrics.width + 24;
    ctx.fillRect(out.width - boxW - 20, out.height - 46, boxW, 30);
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'right';
    ctx.fillText(label, out.width - 32, out.height - 25);
  }

  return out;
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export function downloadCanvasAsPng(canvas: HTMLCanvasElement, filename: string): void {
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
