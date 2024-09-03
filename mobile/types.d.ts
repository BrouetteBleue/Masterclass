declare global {
  type Folder = {
    id: number;
    name: string | null;
    parentId: number | null;
    path: string | null;
  };
  export interface File {
    id?: number | null;
    name: string;
    file_name: string;
    folder_id: number | null;
    thumbnail: string | null;
    date: string;
    duration: number;
    size: number;
    extension: string | undefined;
  }

  type Window = {
    id: number;
    name: string;
    url: string;
    preview: string;
    date: Date;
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
