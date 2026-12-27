/** APIs disponíveis só quando o hub roda como extensão (RF-28). */
interface Tab { id?: number; windowId: number; title?: string; url?: string }
interface ChromeLike {
  tabs: { query(q: object): Promise<Tab[]>; update(id: number, p: object): Promise<unknown> };
  windows: { update(id: number, p: object): Promise<unknown> };
  bookmarks?: { search(q: string): Promise<{ id: string; title: string; url?: string }[]> };
}
const chromeApi = (): ChromeLike | undefined => {
  const api = (globalThis as { chrome?: Partial<ChromeLike> }).chrome;
  return api?.tabs?.query ? (api as ChromeLike) : undefined;
};

export const listTabs = async (): Promise<Tab[]> => (await chromeApi()?.tabs.query({})) ?? [];
export async function focusTab(tab: Tab): Promise<void> {
  await chromeApi()?.tabs.update(tab.id!, { active: true });
  await chromeApi()?.windows.update(tab.windowId, { focused: true });
}
export const searchBookmarks = async (q: string) => (q ? ((await chromeApi()?.bookmarks?.search(q)) ?? []).filter((b) => b.url).slice(0, 8) : []);
export type { Tab };
