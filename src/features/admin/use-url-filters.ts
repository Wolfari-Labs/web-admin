import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

/** Filters live in the URL, so a view can be reloaded and shared. Typing is applied after a pause. */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') ?? '').slice(0, 100);
  const [text, setText] = useState(q);
  const [submitted, setSubmitted] = useState<string>();
  // Only external URL changes should replace a newer draft in the box.
  const [seen, setSeen] = useState(q);
  if (seen !== q) {
    setSeen(q);
    if (submitted !== q && text.trim() !== q) setText(q);
    setSubmitted(undefined);
  }
  const setFilter = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  useEffect(() => {
    if (text.trim() === q) return;
    const timer = setTimeout(() => {
      const search = text.trim();
      setSubmitted(search);
      setFilter('q', search);
    }, 300);
    return () => clearTimeout(timer);
    // Only typing starts the delay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  const clear = () => {
    setText('');
    setSubmitted(undefined);
    setParams({}, { replace: true });
  };
  return { params, q, text, setText, setFilter, clear };
}
