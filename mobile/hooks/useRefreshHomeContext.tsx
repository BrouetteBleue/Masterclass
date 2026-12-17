import {
  useState,
  useCallback,
  useContext,
  createContext,
  ReactNode,
} from 'react';

const RefreshContext = createContext({
  refresh: 0,
  triggerRefresh: () => {},
});

export const useRefreshContext = () => useContext(RefreshContext);

export const RefreshProvider = ({children}: {children: ReactNode}) => {
  // a counter and not a boolean: every opened folder screen triggers a refresh,
  // so a boolean would be toggled back to its previous value
  const [refresh, setRefresh] = useState(0);

  const triggerRefresh = useCallback(() => {
    setRefresh(prev => prev + 1);
  }, []);

  return (
    <RefreshContext.Provider value={{refresh, triggerRefresh}}>
      {children}
    </RefreshContext.Provider>
  );
};
