/** RF-06: espelha o hub em um arquivo no disco (File System Access API). */
import { create } from 'zustand';
import { adapter, afterWrite, reload, useHub } from '../state/store';
import { decryptText, encryptText, isEncrypted } from './crypto-backup';

type Status = 'unsupported' | 'off' | 'ready' | 'permission' | 'password' | 'conflict' | 'error';

interface Handle extends FileSystemFileHandle {
  queryPermission(o: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(o: { mode: 'readwrite' }): Promise<PermissionState>;
}
type Pickers = {
  showSaveFilePicker(o: object): Promise<Handle>;
  showOpenFilePicker(o: object): Promise<Handle[]>;
};

export const vaultSupported = typeof window !== 'undefined' && 'showSaveFilePicker' in window;
export const useVault = create<{ status: Status; file: string; message: string }>(() => ({
  status: vaultSupported ? 'off' : 'unsupported', file: '', message: '',
}));

let password = '';
let timer: ReturnType<typeof setTimeout> | undefined;
let chain: Promise<unknown> = Promise.resolve();
const set = (status: Status, message = '') => useVault.setState({ status, message });
const handleOf = () => adapter.getMeta<Handle>('vaultHandle');
const stampOf = async () => (await adapter.getMeta<number>('vaultStamp')) ?? 0;

async function write(): Promise<void> {
  const handle = await handleOf();
  if (!handle) return;
  useVault.setState({ file: handle.name });
  try {
    if ((await handle.queryPermission({ mode: 'readwrite' })) !== 'granted') return set('permission');
    const file = await handle.getFile();
    const stamp = await stampOf();
    // Alterado por fora (Syncthing, Drive…): nunca sobrescreve sem perguntar.
    if (stamp && file.size && file.lastModified !== stamp) return set('conflict');
    if ((await adapter.getMeta<boolean>('vaultEncrypted')) && !password) return set('password');
    let content = await (await adapter.exportJSON({ includeAssets: true })).text();
    if (password) content = await encryptText(content, password);
    const writable = await handle.createWritable();
    await writable.write(content);
    await writable.close();
    await adapter.setMeta('vaultStamp', (await handle.getFile()).lastModified);
    set('ready');
  } catch (e) {
    set('error', (e as Error).message);
  }
}
/** Um lock entre abas evita que duas gravem ao mesmo tempo (e vejam um conflito falso). */
const locked = () => navigator.locks.request('hub-vault', write);
const flush = () => (chain = chain.then(locked, locked));

export async function initVault(): Promise<void> {
  if (!vaultSupported) return;
  // Registrado mesmo sem vínculo: outra aba pode vincular depois.
  afterWrite.add(schedule);
  const handle = await handleOf();
  if (!handle) return;
  useVault.setState({ file: handle.name });
  if ((await handle.queryPermission({ mode: 'readwrite' })) !== 'granted') return set('permission');
  await check(handle);
}

async function check(handle: Handle) {
  const file = await handle.getFile();
  const stamp = await stampOf();
  if (stamp && file.size && file.lastModified !== stamp) return set('conflict');
  // Pega alterações feitas logo antes de fechar a aba.
  if ((useHub.getState().snapshot?.settings.lastChangeAt ?? 0) > stamp) await flush();
  else set((await adapter.getMeta<boolean>('vaultEncrypted')) && !password ? 'password' : 'ready');
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), 1000);
}

async function link(handle: Handle, secret: string) {
  password = secret;
  await adapter.setMeta('vaultHandle', handle);
  await adapter.setMeta('vaultEncrypted', !!secret);
  await adapter.setMeta('vaultStamp', undefined);
  useVault.setState({ file: handle.name });
  afterWrite.add(schedule);
}

export async function createVault(secret: string): Promise<void> {
  const handle = await (window as unknown as Pickers).showSaveFilePicker({ suggestedName: secret ? 'hub-vault.hub.enc' : 'hub-vault.json' });
  await link(handle, secret);
  await flush();
}

export async function openVault(secret: string, mode: 'merge' | 'replace'): Promise<void> {
  const [handle] = await (window as unknown as Pickers).showOpenFilePicker({});
  if (!handle || (await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') return;
  const text = await (await handle.getFile()).text();
  const encrypted = isEncrypted(text);
  if (encrypted && !secret) throw new Error('Este arquivo é criptografado: informe a senha.');
  await adapter.importJSON(encrypted ? await decryptText(text, secret) : text, mode);
  await reload();
  await link(handle, encrypted ? secret : '');
  await flush();
}

/** Precisa de um clique: o navegador só concede permissão após um gesto. */
export async function reconnectVault(secret = ''): Promise<void> {
  const handle = await handleOf();
  if (!handle || (await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') return;
  if (secret) {
    const text = await (await handle.getFile()).text();
    if (isEncrypted(text)) await decryptText(text, secret);
    password = secret;
  }
  await check(handle);
}

export async function loadFromVault(secret = password): Promise<void> {
  const handle = await handleOf();
  if (!handle) return;
  const file = await handle.getFile();
  const text = await file.text();
  await adapter.importJSON(isEncrypted(text) ? await decryptText(text, secret) : text, 'replace');
  password = isEncrypted(text) ? secret : '';
  await adapter.setMeta('vaultStamp', file.lastModified);
  await reload();
  set('ready');
}

export async function overwriteVault(secret = password): Promise<void> {
  password = secret;
  await adapter.setMeta('vaultStamp', undefined);
  await flush();
}

export async function unlinkVault(): Promise<void> {
  clearTimeout(timer);
  password = '';
  for (const key of ['vaultHandle', 'vaultStamp', 'vaultEncrypted']) await adapter.setMeta(key, undefined);
  useVault.setState({ status: 'off', file: '', message: '' });
}
