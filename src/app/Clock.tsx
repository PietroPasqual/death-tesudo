import { useEffect, useState } from 'react';

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const date = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

export function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow((was) => (time.format(was) === time.format(new Date()) ? was : new Date())), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time className="clock" dateTime={now.toISOString()}>
      <span className="clock-time">{time.format(now)}</span>
      <span className="clock-date">{date.format(now)}</span>
    </time>
  );
}
