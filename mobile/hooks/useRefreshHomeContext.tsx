import {
  useState,
  useCallback,
  useContext,
  createContext,
  ReactNode,
} from 'react';

const RefreshContext = createContext({
  refresh: false,
  triggerRefresh: () => {},
});

export const useRefreshContext = () => useContext(RefreshContext);

export const RefreshProvider = ({children}: {children: ReactNode}) => {
  const [refresh, setRefresh] = useState(false);

  const triggerRefresh = useCallback(() => {
    console.log('Refresh triggered');
    setRefresh(prev => !prev);
  }, []);

  return (
    <RefreshContext.Provider value={{refresh, triggerRefresh}}>
      {children}
    </RefreshContext.Provider>
  );
};
