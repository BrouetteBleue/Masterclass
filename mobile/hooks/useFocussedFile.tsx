import React, {useState, useCallback, useContext, createContext} from 'react';

interface FocussedFileContextType {
  focussedFileId: number | null;
  setFocussedFileId: (id: number | null) => void;
  positionX: number;
  positionY: number;
  setPositionX: (x: number) => void;
  setPositionY: (y: number) => void;
}

const FocussedFileContext = createContext<FocussedFileContextType>({
  focussedFileId: null,
  setFocussedFileId: (id: number | null) => {},
  positionX: 0,
  positionY: 0,
  setPositionX: (x: number) => {},
  setPositionY: (y: number) => {},
});

export const useFocussedFile = () => {
  return useContext(FocussedFileContext);
};

export const FocussedFileProvider = ({children}) => {
  const [focussedFileId, setFocussedFileId] = useState<number | null>(null);
  const [positionX, setPositionX] = useState(0);
  const [positionY, setPositionY] = useState(0);

  const handleSetFocussedFile = useCallback((id: number | null) => {
    setFocussedFileId(id);
  }, []);

  return (
    <FocussedFileContext.Provider
      value={{
        focussedFileId,
        setFocussedFileId: handleSetFocussedFile,
        positionX,
        positionY,
        setPositionX,
        setPositionY,
      }}>
      {children}
    </FocussedFileContext.Provider>
  );
};
