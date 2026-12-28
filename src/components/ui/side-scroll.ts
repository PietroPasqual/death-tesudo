import { useEffect, type RefObject } from 'react';

/** A roda do mouse comum só anda na vertical; em uma fileira ela passa a andar de lado. */
export function useSideScroll(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const row = ref.current;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || row!.scrollWidth <= row!.clientWidth) return;
      e.preventDefault();
      row!.scrollLeft += e.deltaMode ? e.deltaY * 30 : e.deltaY;
    };
    row?.addEventListener('wheel', onWheel, { passive: false });
    return () => row?.removeEventListener('wheel', onWheel);
  }, [ref]);
}
