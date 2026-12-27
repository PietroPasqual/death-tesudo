import { useEffect, useState } from 'react';
import { ConfirmButton } from '../../components/ui';
import { adapter, useHub, wipeHub } from '../../state/store';
import * as vault from '../../storage/file-vault';
import { exportBackup, importFile, isBookmarksFile } from './backup';

const size = (bytes: number) => (bytes < 1_048_576 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`);

export default function DataPanel() {
  const snapshot = useHub((s) => s.snapshot);
  const { status, file: vaultFile, message } = vault.useVault();
  const [usage, setUsage] = useState<{ bytes: number; persistent: boolean }>();
  const [includeAssets, setIncludeAssets] = useState(true);
  const [exportPassword, setExportPassword] = useState('');
  const [chosen, setChosen] = useState<File>();
  const [importPassword, setImportPassword] = useState('');
  const [vaultPassword, setVaultPassword] = useState('');
  const [exportRepeat, setExportRepeat] = useState('');
  const [vaultRepeat, setVaultRepeat] = useState('');
  const [result, setResult] = useState('');

  useEffect(() => { void adapter.getStorageUsage().then(setUsage); }, [snapshot]);

  const run = (job: () => Promise<unknown>) => {
    setResult('');
    job().then((r) => typeof r === 'string' && setResult(r)).catch((e: Error) => e.name !== 'AbortError' && setResult(`⚠ ${e.message}`));
  };
  const bookmarks = chosen && isBookmarksFile(chosen);

  return (
    <div className="grid gap-5">
      <section className="grid gap-2">
        <h3 className="font-semibold">Armazenamento local</h3>
        <p className="text-sm">
          Persistência: <strong data-testid="persist">{usage ? (usage.persistent ? 'ativa' : 'não garantida') : '…'}</strong> · Espaço usado: <strong>{usage ? size(usage.bytes) : '…'}</strong>
        </p>
        {usage && !usage.persistent && (
          <button className="btn justify-self-start" onClick={() => run(async () => {
            const ok = await navigator.storage?.persist?.();
            setUsage(await adapter.getStorageUsage());
            return ok ? 'Persistência ativada.' : 'O navegador não concedeu. Instalar o app ou favoritar o site costuma ajudar.';
          })}>Pedir persistência</button>
        )}
      </section>

      <section className="grid gap-2">
        <h3 className="font-semibold">Exportar</h3>
        <label className="tap flex items-center gap-2 text-sm"><input type="checkbox" checked={includeAssets} onChange={(e) => setIncludeAssets(e.target.checked)} /> Incluir ícones e wallpapers</label>
        <label className="label">Senha (opcional, gera .hub.enc)<input className="field" type="password" autoComplete="new-password" value={exportPassword} onChange={(e) => setExportPassword(e.target.value)} /></label>
        {exportPassword && (
          <>
            <label className="label">Repita a senha<input className="field" type="password" autoComplete="new-password" value={exportRepeat} onChange={(e) => setExportRepeat(e.target.value)} /></label>
            <p className="muted text-xs">Sem essa senha não há como recuperar o backup.{exportRepeat && exportRepeat !== exportPassword && ' As senhas não conferem.'}</p>
          </>
        )}
        <button className="btn btn-primary justify-self-start" disabled={!!exportPassword && exportRepeat !== exportPassword} onClick={() => run(() => exportBackup({ includeAssets, password: exportPassword }))}>Baixar backup</button>
      </section>

      <section className="grid gap-2">
        <h3 className="font-semibold">Importar</h3>
        <label className="label">Backup (.json, .hub.enc) ou favoritos (.html)
          <input className="field" type="file" accept=".json,.enc,.html,.htm" onChange={(e) => setChosen(e.target.files?.[0])} />
        </label>
        {chosen && !bookmarks && <label className="label">Senha (se criptografado)<input className="field" type="password" value={importPassword} onChange={(e) => setImportPassword(e.target.value)} /></label>}
        {chosen && (
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" onClick={() => run(() => importFile(chosen, 'merge', importPassword))}>{bookmarks ? 'Importar favoritos' : 'Mesclar'}</button>
            {!bookmarks && <ConfirmButton confirm="Clique de novo para apagar e substituir" onConfirm={() => run(() => importFile(chosen, 'replace', importPassword))}>Substituir tudo</ConfirmButton>}
          </div>
        )}
      </section>

      <section className="grid gap-2">
        <h3 className="font-semibold">Vault local</h3>
        {status === 'unsupported' ? (
          <p className="muted text-sm">Este navegador não permite salvar direto em um arquivo. Use “Baixar backup”; o hub lembra você de tempos em tempos.</p>
        ) : (
          <>
            <p className="text-sm">
              {status === 'off' && 'Salva automaticamente em um arquivo no seu computador.'}
              {status === 'ready' && `Salvando em ${vaultFile}.`}
              {status === 'permission' && `É preciso autorizar de novo o acesso a ${vaultFile}.`}
              {status === 'password' && `Informe a senha para continuar salvando em ${vaultFile}.`}
              {status === 'conflict' && `⚠ ${vaultFile} foi alterado fora do hub. Escolha qual versão vale.`}
              {status === 'error' && `⚠ Falha ao salvar em ${vaultFile}: ${message}`}
            </p>
            <label className="label">Senha do Vault (opcional)<input className="field" type="password" autoComplete="off" value={vaultPassword} onChange={(e) => setVaultPassword(e.target.value)} /></label>
            {status === 'off' && vaultPassword && (
              <>
                <label className="label">Repita a senha (para criar um arquivo novo)<input className="field" type="password" autoComplete="off" value={vaultRepeat} onChange={(e) => setVaultRepeat(e.target.value)} /></label>
                <p className="muted text-xs">Sem essa senha não há como abrir o arquivo.{vaultRepeat && vaultRepeat !== vaultPassword && ' As senhas não conferem.'}</p>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              {status === 'off' ? (
                <>
                  <button className="btn" disabled={!!vaultPassword && vaultRepeat !== vaultPassword} onClick={() => run(() => vault.createVault(vaultPassword))}>Criar arquivo</button>
                  <button className="btn" onClick={() => run(() => vault.openVault(vaultPassword, 'merge'))}>Abrir e mesclar</button>
                  <ConfirmButton confirm="Clique de novo para substituir" onConfirm={() => run(() => vault.openVault(vaultPassword, 'replace'))}>Abrir e substituir</ConfirmButton>
                </>
              ) : (
                <>
                  {(status === 'permission' || status === 'password' || status === 'error') && <button className="btn btn-primary" onClick={() => run(() => vault.reconnectVault(vaultPassword))}>Reconectar</button>}
                  {status === 'conflict' && (
                    <>
                      <ConfirmButton confirm="Clique de novo: substitui o hub" onConfirm={() => run(() => vault.loadFromVault(vaultPassword || undefined))}>Usar o arquivo</ConfirmButton>
                      <ConfirmButton confirm="Clique de novo: sobrescreve o arquivo" onConfirm={() => run(() => vault.overwriteVault(vaultPassword || undefined))}>Usar este navegador</ConfirmButton>
                    </>
                  )}
                  <button className="btn" onClick={() => run(vault.unlinkVault)}>Desvincular</button>
                </>
              )}
            </div>
          </>
        )}
      </section>

      {result && <p key={result} role="status" ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className="panel p-3 text-sm">{result}</p>}

      <section className="grid gap-2">
        <h3 className="font-semibold">Zona de perigo</h3>
        <ConfirmButton confirm="Clique de novo para apagar tudo" onConfirm={() => run(async () => {
          await vault.unlinkVault();
          await wipeHub();
          localStorage.removeItem('hub-boot');
          location.reload();
        })}>Apagar todos os dados locais</ConfirmButton>
      </section>
    </div>
  );
}
