// List of the folders of the library, to choose a destination: the open
// folder on top, with a button to go up, then its subfolders.
import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {fetchFiles} from '@/functions/Files';
import {getFolderInfo} from '@/functions/Folders';
import AppText from '@/components/ui/AppText';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';
import {colors, radius, spacing} from '@/theme';

interface FolderBrowserProps {
  folder: FolderType | null; // null = root of the library
  onChange: (folder: FolderType | null) => void;
  hiddenId?: number; // a folder that can't be opened: the one being moved
}

export default function FolderBrowser({
  folder,
  onChange,
  hiddenId,
}: FolderBrowserProps) {
  const [subfolders, setSubfolders] = useState<FolderType[]>([]);

  useEffect(() => {
    const request = new AbortController();
    fetchFiles(folder?.id ?? null, 'folders').then(result => {
      if (!request.signal.aborted) {
        setSubfolders(result.filter(item => item.id !== hiddenId));
      }
    });
    return () => request.abort();
  }, [folder, hiddenId]);

  const goUp = async () => {
    const parentId = folder?.parent_id ?? null;
    onChange(parentId === null ? null : await getFolderInfo(parentId));
  };

  const open = async (folderId: number) => {
    onChange(await getFolderInfo(folderId));
  };

  return (
    <View style={styles.list}>
      <View style={[styles.row, styles.separator]}>
        {folder ? (
          <IconButton
            icon="chevronLeft"
            label="Dossier parent"
            onPress={goUp}
            style={{marginLeft: -spacing.sm}}
          />
        ) : (
          <Icon name="library" size={22} color={colors.accent} />
        )}
        <AppText variant="bodyStrong" numberOfLines={1} style={{flex: 1}}>
          {folder ? folder.name : 'Bibliothèque'}
        </AppText>
      </View>
      {subfolders.length === 0 ? (
        <AppText
          variant="caption"
          color="tertiary"
          style={{padding: spacing.lg}}>
          Aucun sous-dossier
        </AppText>
      ) : (
        subfolders.map((item, index) => (
          <Pressable
            key={item.id}
            onPress={() => open(item.id)}
            accessibilityRole="button"
            accessibilityLabel={`Ouvrir le dossier ${item.name}`}
            style={({pressed}) => [
              styles.row,
              index < subfolders.length - 1 && styles.separator,
              pressed && {backgroundColor: colors.surfaceHighlight},
            ]}>
            <Icon name="folder" size={22} color={colors.textSecondary} />
            <AppText numberOfLines={1} style={{flex: 1}}>
              {item.name}
            </AppText>
            <Icon name="chevronRight" size={20} color={colors.textTertiary} />
          </Pressable>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  separator: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
