import { useEffect, useState } from 'react';
import type { ClockFace } from '../lib/model';

const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const date = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

function Hands({ now }: { now: Date }) {
  const minutes = now.getMinutes();
  return (
    <svg className="clock-face" width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <circle className="clock-case" cx="24" cy="24" r="22" />
      <path className="clock-marks" d="M24 5v4M24 39v4M5 24h4M39 24h4" />
      <path className="clock-hour" d="M24 25V14" transform={`rotate(${(now.getHours() % 12) * 30 + minutes / 2} 24 24)`} />
      <path className="clock-minute" d="M24 26V8" transform={`rotate(${minutes * 6} 24 24)`} />
      <circle className="clock-pin" cx="24" cy="24" r="2.5" />
    </svg>
  );
}

export function Clock({ face = 'digital' }: { face?: ClockFace }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow((was) => (time.format(was) === time.format(new Date()) ? was : new Date())), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time className="clock" data-face={face} dateTime={now.toISOString()}>
      {face === 'hands' && <Hands now={now} />}
      <span className={face === 'hands' ? 'sr-only' : 'clock-time'}>{time.format(now)}</span>
      <span className="clock-date">{date.format(now)}</span>
    </time>
  );
}
