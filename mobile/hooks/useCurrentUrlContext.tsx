import React, {
  useState,
  useCallback,
  useContext,
  createContext,
  ReactNode,
} from 'react';

interface CurrentUrlContextType {
  currentUrl: string | null;
  isAudio: boolean;
  id: number | null;
  data: (FileType | FolderType)[];
  setData: (data: (FileType | FolderType)[]) => void;
  setCurrentUrl: (
    url: string | null,
    id: number | null,
    isAudio: boolean,
  ) => void;
}

const CurrentUrlContext = createContext<CurrentUrlContextType>({
  currentUrl: null,
  id: null,
  isAudio: false,
  data: [],
  setData: (data: (FileType | FolderType)[]) => {},
  setCurrentUrl: (
    url: string | null,
    id: number | null,
    isAudio: boolean,
  ) => {},
});

// hook to get the current url
export const useCurrentUrl = () => {
  return useContext(CurrentUrlContext);
};

// provider to wrap a component and provide the current url
export const CurrentUrlProvider = ({children}: {children: ReactNode}) => {
  const [currentUrl, setCurrentUrl] = useState<string | null>(null);
  const [id, setId] = useState<number | null>(null);
  const [isAudio, setIsAudio] = useState<boolean>(false);
  const [data, setData] = useState<(FileType | FolderType)[]>([]);

  const handleSetCurrentUrl = useCallback(
    (url: string | null, id: number | null, isAudio: boolean) => {
      // console.log("Setting URL:", url, "isAudio:", isAudio);
      setCurrentUrl(url);
      setId(id);
      setIsAudio(isAudio);
    },
    [],
  );

  return (
    <CurrentUrlContext.Provider
      value={{
        currentUrl,
        isAudio,
        id,
        data,
        setData,
        setCurrentUrl: handleSetCurrentUrl,
      }}>
      {children}
    </CurrentUrlContext.Provider>
  );
};
