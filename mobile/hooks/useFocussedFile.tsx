import React, {
  useState,
  useCallback,
  useContext,
  createContext,
  ReactNode,
} from 'react';
import {FocussedFileType} from '@/utils/constants';

interface FocussedFileContextType {
  focussedFile: FileType | FolderType | null;
  fileType: FocussedFileType | null;
  positionX: number;
  positionY: number;
  setFocussedFile: (
    file: FileType | FolderType | null,
    type: FocussedFileType | null,
  ) => void;
  setPositionX: (x: number) => void;
  setPositionY: (y: number) => void;
}

const FocussedFileContext = createContext<FocussedFileContextType>({
  focussedFile: null,
  fileType: null,
  positionX: 0,
  positionY: 0,
  setFocussedFile: (
    file: FileType | FolderType | null,
    type: FocussedFileType | null,
  ) => {},
  setPositionX: (x: number) => {},
  setPositionY: (y: number) => {},
});

export const useFocussedFile = () => {
  return useContext(FocussedFileContext);
};

export const FocussedFileProvider = ({children}: {children: ReactNode}) => {
  const [focussedFile, setFocussedFile] = useState<
    FileType | FolderType | null
  >(null);
  const [fileType, setFileType] = useState<FocussedFileType | null>(null);
  const [positionX, setPositionX] = useState(0);
  const [positionY, setPositionY] = useState(0);

  const handleSetFocussedFile = useCallback(
    (file: FileType | FolderType | null, type: FocussedFileType | null) => {
      setFocussedFile(file);
      setFileType(type);
    },
    [],
  );

  return (
    <FocussedFileContext.Provider
      value={{
        focussedFile,
        fileType,
        positionX,
        positionY,
        setFocussedFile: handleSetFocussedFile,
        setPositionX,
        setPositionY,
      }}>
      {children}
    </FocussedFileContext.Provider>
  );
};
