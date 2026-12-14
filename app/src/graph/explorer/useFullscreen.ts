import { useCallback, useEffect, useState, type RefObject } from 'react';

export function useFullscreen(
  rootRef: RefObject<HTMLElement | null>,
  buttonRef: RefObject<HTMLButtonElement | null>,
) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      const sec = rootRef.current;
      if (!sec) return;
      if (document.fullscreenElement === sec) {
        setExpanded(true);
      } else if (!sec.classList.contains('ex-overlay')) {
        setExpanded(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const sec = rootRef.current;
    if (!sec) return;
    if (expanded) {
      if (document.fullscreenElement === sec) {
        await document.exitFullscreen();
      } else {
        sec.classList.remove('ex-overlay');
        setExpanded(false);
      }
      buttonRef.current?.focus({ preventScroll: true });
      return;
    }
    try {
      if (!sec.requestFullscreen) throw new Error('no-fs');
      await sec.requestFullscreen();
      setExpanded(true);
    } catch {
      sec.classList.add('ex-overlay');
      setExpanded(true);
    }
    buttonRef.current?.focus({ preventScroll: true });
  };

  const collapseOverlay = useCallback(() => {
    const sec = rootRef.current;
    if (expanded && sec?.classList.contains('ex-overlay')) {
      sec.classList.remove('ex-overlay');
      setExpanded(false);
    }
  }, [expanded, rootRef]);

  return { expanded, toggleFullscreen, collapseOverlay };
}
