export function isFile(item: FileType | FolderType): item is FileType {
  return (item as FileType).extension !== undefined;
}

export function isFolder(item: FileType | FolderType): item is FolderType {
  return (item as FolderType).path !== undefined;
}
