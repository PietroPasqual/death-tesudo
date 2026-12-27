import type { UrlDoubt } from '../../lib/url-doubt';

export function UrlDoubtPrompt({ doubt, onUse, onKeep, onFix }: {
  doubt: UrlDoubt; onUse: (url: string) => void; onKeep: () => void; onFix: () => void;
}) {
  return (
    <div role="alert" ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className="panel flex flex-wrap items-center justify-end gap-2 p-3 text-sm">
      <p className="w-full break-words">
        <strong>Esse endereço está certo?</strong> “{doubt.host}” {doubt.reason}.
        {doubt.suggestion && <> Você quis dizer <span className="font-mono">{doubt.suggestion}</span>?</>}
      </p>
      <button type="button" className="btn" onClick={onFix}>Corrigir</button>
      <button type="button" className="btn" onClick={onKeep}>Está certo</button>
      {doubt.suggestion && <button type="button" className="btn btn-primary" onClick={() => onUse(doubt.suggestion!)}>Usar sugestão</button>}
    </div>
  );
}
