import { useEffect } from 'react';

let activeLockCount = 0;
let savedBodyOverflow = '';
let savedHtmlOverflow = '';

/**
 * Hook to lock background scrolling on body and html when a modal or pop-up is active.
 * Uses reference counting so overlapping modal transitions cannot capture 'hidden'
 * as the baseline overflow state.
 */
export const useLockBodyScroll = (lock: boolean): void => {
  useEffect(() => {
    if (!lock) return;

    if (activeLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      savedHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }
    activeLockCount += 1;

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
        document.documentElement.style.overflow = savedHtmlOverflow;
      }
    };
  }, [lock]);
};
