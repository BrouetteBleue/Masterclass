declare global {
  type FolderType = {
    id: number;
    name: string;
    parent_id: number | null;
    date: string;
    path: string;
  };
  type FileType = {
    id: number;
    name: string;
    folder_path: string;
    folder_id: number | null;
    thumbnail: string | null;
    date: string;
    duration: number;
    size: number;
    extension: string;
  };

  type NewFile = {
    name: string;
    folder_id: number | null;
    thumbnail: string | null;
    date: string;
    duration: number;
    size: number;
    extension: string;
  };

  type DLModal = {
    modalVisible: boolean;
    setModalVisible: (visible: boolean) => void;
    directoryModalVisible: boolean;
    setDirectoryModalVisible: (visible: boolean) => void;
    mediaInfos: {url: string; title: string};
  };

  type WVNavigationBar = {
    goBack: () => void;
    goForward: () => void;
    canGoBack: boolean;
    canGoForward: boolean;
    currentUrl: string; // what the share button sends
    tabCount: number;
    onShowTabs: () => void;
  };
}
export {};
