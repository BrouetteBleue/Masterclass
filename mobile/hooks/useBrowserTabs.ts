import {useCallback, useEffect, useRef, useState} from 'react';
import {EventRegister} from 'react-native-event-listeners';
import {
  BrowserTab,
  deletePreview,
  deleteTab,
  getTabs,
  insertTab,
  savePreview,
  updateTab,
} from '@/functions/Windows';

// sent by the settings: every tab closed (with the tab left) / the sites'
// data erased (the page shown is loaded again, signed out)
export const CLOSE_ALL_TABS = 'closeAllTabs';
export const BROWSER_DATA_CLEARED = 'browserDataCleared';

// The tabs of the browser: one is shown, the others keep their address,
// title and a screenshot. Every change is saved at once.
export function useBrowserTabs() {
  const [tabs, setTabs] = useState<BrowserTab[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const tabsRef = useRef(tabs); // latest tabs for the async actions
  tabsRef.current = tabs;

  useEffect(() => {
    (async () => {
      const saved = await getTabs();
      const opened = saved.length > 0 ? saved : [await insertTab()];
      setTabs(opened);
      setActiveId(opened[opened.length - 1].id); // the last one opened
    })().catch(error => console.warn('Onglets illisibles', error));
  }, []);

  const patchTab = useCallback(
    (id: number, fields: Partial<Omit<BrowserTab, 'id'>>) => {
      setTabs(current =>
        current.map(tab => (tab.id === id ? {...tab, ...fields} : tab)),
      );
      updateTab(id, fields).catch(error =>
        console.warn('Onglet non enregistré', error),
      );
    },
    [],
  );

  const newTab = useCallback(async () => {
    const tab = await insertTab();
    setTabs(current => [...current, tab]);
    setActiveId(tab.id);
  }, []);

  const closeTab = useCallback(async (id: number) => {
    const current = tabsRef.current;
    const index = current.findIndex(tab => tab.id === id);
    if (index === -1) {
      return;
    }
    await deleteTab(current[index]);
    const others = current.filter(tab => tab.id !== id);
    // there is always a tab
    const remaining = others.length > 0 ? others : [await insertTab()];
    setTabs(remaining);
    // closing the tab shown: show its neighbour, like Safari
    setActiveId(active =>
      active === id || remaining.length === 1
        ? remaining[Math.min(index, remaining.length - 1)].id
        : active,
    );
  }, []);

  // from the settings, which already closed every tab in the database
  // (the browser may not be open): show the empty one left
  useEffect(() => {
    const listener = EventRegister.addEventListener(
      CLOSE_ALL_TABS,
      (tab: BrowserTab) => {
        setTabs([tab]);
        setActiveId(tab.id);
      },
    );
    return () => {
      if (typeof listener === 'string') {
        EventRegister.removeEventListener(listener);
      }
    };
  }, []);

  // screenshot of the page, taken when the tab overview opens
  const setPreview = useCallback(
    async (id: number, tmpUri: string) => {
      const old = tabsRef.current.find(tab => tab.id === id)?.preview ?? null;
      const preview = await savePreview(id, tmpUri);
      patchTab(id, {preview});
      await deletePreview(old);
    },
    [patchTab],
  );

  return {
    tabs,
    activeId,
    activeTab: tabs.find(tab => tab.id === activeId) ?? null,
    isReady: activeId !== null,
    selectTab: setActiveId,
    newTab,
    closeTab,
    patchTab,
    setPreview,
  };
}
