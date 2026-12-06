import { useEffect, useState } from 'react';

const IMAGE_KEY = 'cln.overlay.image';

/**
 * Measurement overlay for fidelity work. Open the app with ?overlay to show it, load a screenshot
 * taken by hand of the reference screen, and compare at matching viewport sizes. The image never
 * leaves this browser; nothing from the reference product is bundled or fetched.
 */
export function MeasureOverlay() {
  const enabled = new URLSearchParams(window.location.search).has('overlay');
  const [image, setImage] = useState<string | null>(() => (enabled ? localStorage.getItem(IMAGE_KEY) : null));
  const [opacity, setOpacity] = useState(0.5);
  const [mode, setMode] = useState<'normal' | 'difference'>('difference');
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'o') setVisible((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      {image && visible && (
        <img
          className="measure-image"
          src={image}
          alt=""
          style={{ opacity, mixBlendMode: mode }}
          draggable={false}
        />
      )}
      <form className="measure-panel" aria-label="Measurement overlay" onSubmit={(e) => e.preventDefault()}>
        <label>
          Reference
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                const url = String(reader.result);
                setImage(url);
                try {
                  localStorage.setItem(IMAGE_KEY, url);
                } catch {
                  // Large screenshots may not fit; the overlay still works for this session.
                }
              };
              reader.readAsDataURL(file);
            }}
          />
        </label>
        <label>
          Opacity
          <input type="range" min={0} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} />
        </label>
        <label>
          Blend
          <select value={mode} onChange={(e) => setMode(e.target.value as 'normal' | 'difference')}>
            <option value="difference">Difference</option>
            <option value="normal">Normal</option>
          </select>
        </label>
        <span className="measure-hint">
          {window.innerWidth}×{window.innerHeight} · Alt+O toggles
        </span>
      </form>
    </>
  );
}
