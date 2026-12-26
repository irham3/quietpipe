export const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Calls `draw` on every frame while the element is on screen and the tab is
 * visible, and `resize` whenever its size changes. Returns the clean-up.
 */
export function animateOnScreen(node: Element, { draw, resize }: { draw: (now: number, seconds: number) => void; resize: () => void }): () => void {
  let visible = false;
  let frame = 0;
  let before = 0;
  const tick = (now: number) => {
    // A long pause must not become one big jump.
    const seconds = before ? Math.min((now - before) / 1000, 0.05) : 0;
    before = now;
    draw(now, seconds);
    frame = visible && !document.hidden ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (frame) return;
    before = 0;
    frame = requestAnimationFrame(tick);
  };
  const size = new ResizeObserver(() => {
    resize();
    wake();
  });
  const sight = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    if (visible) wake();
  });
  size.observe(node);
  sight.observe(node);
  document.addEventListener('visibilitychange', wake);
  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    sight.disconnect();
    document.removeEventListener('visibilitychange', wake);
  };
}
