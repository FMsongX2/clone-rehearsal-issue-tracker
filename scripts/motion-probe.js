// Motion probe: paste into DevTools on any page (or inject in a test) to sample how one element
// moves frame by frame. It reads computed styles only; nothing from the page is copied.
//
//   const run = motionProbe('.panel', { property: 'transform', durationMs: 800 });
//   // trigger the transition, then:
//   const samples = await run;   // [{ t, value }]
//
// Feed the samples to scripts/fit-easing.mjs to get duration and the closest cubic-bezier.
function motionProbe(selector, { property = 'transform', durationMs = 800 } = {}) {
  const el = document.querySelector(selector);
  if (!el) throw new Error(`No element for ${selector}`);
  const read = () => {
    const raw = getComputedStyle(el)[property];
    if (property === 'transform') {
      if (raw === 'none') return 0;
      const m = new DOMMatrixReadOnly(raw);
      return m.m41; // translateX in px
    }
    return Number.parseFloat(raw);
  };
  return new Promise((resolve) => {
    const samples = [];
    const start = performance.now();
    const tick = (now) => {
      samples.push({ t: +(now - start).toFixed(2), value: read() });
      if (now - start < durationMs) requestAnimationFrame(tick);
      else resolve(samples);
    };
    requestAnimationFrame(tick);
  });
}

if (typeof window !== 'undefined') window.motionProbe = motionProbe;
