import { useEffect, useState } from 'react';

/**
 * Whether page content is currently scrolled under the sticky top and bottom
 * bars. The bars stay transparent until it is, so a screen that fits shows the
 * canvas unbroken.
 */
export function useContentUnder(): { top: boolean; bottom: boolean } {
  const [under, setUnder] = useState({ top: false, bottom: false });

  useEffect(() => {
    const measure = () => {
      const page = document.documentElement;
      const top = window.scrollY > 4;
      const bottom = window.scrollY + window.innerHeight < page.scrollHeight - 4;
      setUnder((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
    };
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    // Answering a task changes the page height without any scroll.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(document.body);
    return () => {
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, []);

  return under;
}
