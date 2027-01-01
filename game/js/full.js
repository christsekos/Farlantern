// Full screen. Some pages that embed the game do not allow it; then it is not offered at all.
const D = globalThis.document;
export const can = () => !!(D && D.fullscreenEnabled && D.documentElement && D.documentElement.requestFullscreen);
export const on = () => !!(D && D.fullscreenElement);
// Only ever called from a click or key press. In full screen the browser would keep Esc for itself; where it can be asked for, Esc pauses as usual and holding it leaves.
export async function toggle(want = !on()) {
  if (!can() || want === on()) return on();
  try { if (want) { await D.documentElement.requestFullscreen({ navigationUI: 'hide' }); await globalThis.navigator?.keyboard?.lock?.(['Escape']); } else { globalThis.navigator?.keyboard?.unlock?.(); await D.exitFullscreen(); } } catch { /* refused: the game goes on in its window */ }
  return on();
}
export const watch = f => { if (D && D.addEventListener) D.addEventListener('fullscreenchange', f); return () => D && D.removeEventListener && D.removeEventListener('fullscreenchange', f); };
