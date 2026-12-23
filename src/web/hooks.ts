import { useEffect, useState, type RefObject } from 'react';

export const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Box { top: number; width: number; height: number }

/** Size of an element, and its offset inside the positioned parent. */
export function useBox(ref: RefObject<HTMLElement | null>): Box | null {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const watch = new ResizeObserver(() => {
      const next = { top: node.offsetTop, width: node.clientWidth, height: node.clientHeight };
      setBox((old) => (old?.width === next.width && old.height === next.height && old.top === next.top ? old : next));
    });
    watch.observe(node);
    return () => { watch.disconnect(); };
  }, [ref]);
  return box;
}

export function onVisible(node: Element, act: (visible: boolean) => void): () => void {
  const watch = new IntersectionObserver(([entry]) => { act(entry?.isIntersecting ?? false); });
  watch.observe(node);
  return () => { watch.disconnect(); };
}
