declare global {
  type Folder = {
    id: number | null;
    name: string | null;
    parentId: number | null;
    path: string | null;
  };

  type DLModal = {
    modalVisible: boolean;
    setModalVisible: (visible: boolean) => void;
    directoryModalVisible: boolean;
    setDirectoryModalVisible: (visible: boolean) => void;
    mediaInfos: {url: string; title: string};
    uri: string;
  };

  type WVNavigationBar = {
    goBack: () => void;
    goForward: () => void;
    canGoBack: boolean;
    canGoForward: boolean;
    loadUrl: (url: string) => void;
  };
}
export {};
