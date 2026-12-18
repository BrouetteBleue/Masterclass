import {
  useState,
  useCallback,
  useContext,
  createContext,
  ReactNode,
} from 'react';

const NavigationContext = createContext({
  currentTitle: 'Bibliothèque',
  canGoBack: false,
  folderId: null as number | null,
  setCurrentTitle: (title: string) => {},
  setCanGoBack: (canGoBack: boolean) => {},
  setFolderId: (folderId: number | null) => {},
});

export const useNavigationContext = () => {
  return useContext(NavigationContext);
};

export const NavigationProvider = ({children}: {children: ReactNode}) => {
  const [currentTitle, setCurrentTitle] = useState('Bibliothèque');
  const [canGoBack, setCanGoBack] = useState(false);
  const [folderId, setFolderId] = useState<number | null>(null);

  const handleSetCurrentTitle = useCallback((title: string) => {
    setCurrentTitle(title);
  }, []);

  const handleSetCanGoBack = useCallback((canGoBack: boolean) => {
    setCanGoBack(canGoBack);
  }, []);

  const handleSetFolderId = useCallback((folderId: number | null) => {
    setFolderId(folderId);
  }, []);

  return (
    <NavigationContext.Provider
      value={{
        currentTitle,
        canGoBack,
        folderId,
        setCurrentTitle: handleSetCurrentTitle,
        setCanGoBack: handleSetCanGoBack,
        setFolderId: handleSetFolderId,
      }}>
      {children}
    </NavigationContext.Provider>
  );
};
