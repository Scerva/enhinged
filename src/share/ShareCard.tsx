import { useEffect, useMemo, useRef, useState } from 'react';
import type { Report } from '../report/ReportPage';
import { Section } from '../report/parts';
import { cardPeriod, cardStats, headlines, type HeadlineId } from './cardData';
import { isIOS } from './device';
import { CARD_H, CARD_W, drawCard, loadCardFonts } from './drawCard';
import './share.css';

const FILE = 'enhinged.png';

/** A picture of one headline and the funnel counts, drawn on this device. */
export function ShareCard({ report }: { report: Report }) {
  const { results, asOf, firstEvent, tz, voice } = report;
  const options = useMemo(() => headlines(results, asOf, voice), [results, asOf, voice]);
  const [picked, setPicked] = useState<HeadlineId | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const headline = options.find((o) => o.id === picked) ?? options[0];

  useEffect(() => {
    if (!headline) return;
    let live = true;
    setFile(null);
    setFailed(false);
    // A font that fails to load falls back to the next in the stack; the card is still drawn.
    void loadCardFonts()
      .catch(() => undefined)
      .then(() => {
        const ctx = canvas.current?.getContext('2d');
        if (!live || !ctx) return;
        drawCard(ctx, { headline, stats: cardStats(results), period: cardPeriod(firstEvent, asOf, tz) });
        // Encoded ahead of the tap: Safari only opens the share sheet directly from a user gesture.
        ctx.canvas.toBlob((b) => {
          if (!live) return;
          if (b) setFile(new File([b], FILE, { type: 'image/png' }));
          else setFailed(true);
        }, 'image/png');
      });
    return () => {
      live = false;
    };
  }, [headline, results, asOf, firstEvent, tz]);

  if (!headline) return null;
  const canShare = file != null && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });
  // On iOS a download goes to Files. Only the share sheet's Save Image reaches Photos, so it is the one button there.
  const sheetOnly = canShare && isIOS(navigator);

  const save = () => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = FILE;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const share = () => {
    if (!file) return;
    navigator.share({ files: [file] }).catch((e: unknown) => {
      if (!(e instanceof DOMException && e.name === 'AbortError')) save();
    });
  };

  return (
    <Section id="share" title="Share it">
      <div className="share">
        <canvas
          ref={canvas}
          width={CARD_W}
          height={CARD_H}
          role="img"
          aria-label={`Share card. ${headline.label}: ${headline.figure}. ${headline.text}`}
        />
        <div className="share-side">
          <fieldset className="share-picks">
            <legend>Headline</legend>
            {options.map((o) => (
              <label key={o.id}>
                <input type="radio" name="headline" checked={o.id === headline.id} onChange={() => setPicked(o.id)} />
                <span>{o.chip}</span>
              </label>
            ))}
          </fieldset>
          <div className="share-actions">
            {canShare && (
              <button className="share-main" onClick={share}>
                {sheetOnly ? 'Save or share' : 'Share'}
              </button>
            )}
            {!sheetOnly && (
              <button className={canShare ? 'share-alt' : 'share-main'} onClick={save} disabled={!file}>
                Save image
              </button>
            )}
          </div>
          <p className="share-note">
            {failed ? 'This browser couldn’t make the image. A screenshot of the card works too.' : 'No names, messages or cities. The image is made on your device.'}
          </p>
        </div>
      </div>
    </Section>
  );
}
