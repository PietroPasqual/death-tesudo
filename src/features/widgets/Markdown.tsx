import type { ReactNode } from 'react';
import { sanitizeUrl } from '../../lib/url-guard';

/** Subconjunto de Markdown gerando elementos React (sem HTML cru). */
function inline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/).map((part, i) => {
    if (/^`.+`$/.test(part)) return <code key={i} className="rounded bg-[var(--s2)] px-1">{part.slice(1, -1)}</code>;
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    const url = link && sanitizeUrl(link[2]);
    if (url) return <a key={i} href={url} target="_blank" rel="noreferrer" className="underline">{link[1]}</a>;
    return part;
  });
}

export function Markdown({ source }: { source: string }) {
  return (
    <div className="grid gap-1 text-sm">
      {source.split('\n').map((line, i) => {
        const h = /^(#{1,3})\s+(.*)/.exec(line);
        if (h) return <p key={i} className={h[1]!.length === 1 ? 'text-lg font-bold' : 'font-semibold'}>{inline(h[2]!)}</p>;
        const li = /^\s*[-*]\s+(.*)/.exec(line);
        if (li) return <p key={i} className="pl-3">• {inline(li[1]!)}</p>;
        return <p key={i} className="min-h-3 break-words">{inline(line)}</p>;
      })}
    </div>
  );
}
