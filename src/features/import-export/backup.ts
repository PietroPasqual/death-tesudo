import { applyBookmarks, parseBookmarks } from '../../lib/bookmarks';
import { adapter, apply, reload, useHub } from '../../state/store';
import { decryptText, encryptText, isEncrypted } from '../../storage/crypto-backup';

export async function exportBackup({ includeAssets, password }: { includeAssets: boolean; password: string }): Promise<void> {
  let blob = await adapter.exportJSON({ includeAssets });
  if (password) blob = new Blob([await encryptText(await blob.text(), password)], { type: 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `kabin-${new Date().toLocaleDateString('sv')}.${password ? 'hub.enc' : 'json'}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  apply((s) => ({ ...s, settings: { ...s.settings, lastBackupAt: Date.now() } }), { touch: false });
}

export const isBookmarksFile = (file: File) => /\.html?$/i.test(file.name);

/** Retorna um resumo legível do que entrou. */
export async function importFile(file: File, mode: 'merge' | 'replace', password: string): Promise<string> {
  if (file.size > 50_000_000) throw new Error('Arquivo grande demais (limite de 50 MB).');
  let text = await file.text();
  if (isBookmarksFile(file)) {
    const { entries, skipped } = parseBookmarks(text);
    if (!entries.length) throw new Error('Nenhum favorito válido encontrado.');
    const { workspaceId } = useHub.getState();
    apply((s) => applyBookmarks(s, workspaceId, entries));
    return `${entries.length} favoritos importados para este workspace${skipped ? `; ${skipped} URLs inseguras ou inválidas descartadas` : ''}.`;
  }
  if (isEncrypted(text)) {
    if (!password) throw new Error('Arquivo criptografado: informe a senha.');
    text = await decryptText(text, password);
  }
  try {
    JSON.parse(text);
  } catch {
    throw new Error('Este arquivo não é um backup da Kabin, ou está incompleto.');
  }
  const report = await adapter.importJSON(text, mode);
  await reload();
  const skipped = report.skipped.length ? ` Descartados (${report.skipped.length}): ${report.skipped.slice(0, 5).join('; ')}.` : '';
  return `Importados ${report.workspaces} workspaces, ${report.groups} grupos e ${report.items} apps.${skipped}`;
}
