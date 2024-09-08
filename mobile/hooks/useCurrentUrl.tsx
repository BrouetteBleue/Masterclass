import React, {useState, useEffect, useCallback, useContext, createContext} from 'react';

interface CurrentUrlContextType {
  currentUrl: string | null;
  isAudio: boolean;
  setCurrentUrl: (url: string | null, isAudio: boolean) => void;
}

const CurrentUrlContext = createContext<CurrentUrlContextType>({
  currentUrl: null,
  isAudio: false,
  setCurrentUrl: (url: string | null, isAudio: boolean) => {},
});

// hook to get the current url
export const useCurrentUrl = () => {
  return useContext(CurrentUrlContext);
};

// provider to wrap a component and provide the current url
export const CurrentUrlProvider = ({children}) => {
  const [currentUrl, setCurrentUrl] = useState<string | null>(null);
  const [isAudio, setIsAudio] = useState<boolean>(false);

  const handleSetCurrentUrl = useCallback(
    (url: string | null, isAudio: boolean) => {
      console.log("Setting URL:", url, "isAudio:", isAudio);
      setCurrentUrl(url);
      setIsAudio(isAudio);
    },
    [],
  );

  useEffect(() => {
    console.log('isAudio changed:', isAudio);
  }, [isAudio]);

  return (
    <CurrentUrlContext.Provider
      value={{currentUrl, isAudio, setCurrentUrl: handleSetCurrentUrl}}>
      {children}
    </CurrentUrlContext.Provider>
  );
};
