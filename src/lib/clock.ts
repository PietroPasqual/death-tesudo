import { useEffect, useState } from 'react';

/** A hora de agora; só muda na virada. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow((was) => { const next = new Date(); return next.getHours() === was.getHours() ? was : next; }), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
