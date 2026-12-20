// Full screen chooser of the folder where a file or a folder goes.
import React, {useEffect, useState} from 'react';
import {Modal, ScrollView, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {getFolderInfo} from '@/functions/Folders';
import {getParentId} from '@/functions/Move';
import FolderBrowser from '@/components/FolderBrowser';
import AppText from '@/components/ui/AppText';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import {formatName} from '@/utils/format';
import {isFile} from '@/utils/utils';
import {colors, spacing} from '@/theme';

interface MoveDialogProps {
  item: FileType | FolderType;
  onMove: (targetId: number | null) => Promise<void>;
  onClose: () => void;
}

export default function MoveDialog({item, onMove, onClose}: MoveDialogProps) {
  const insets = useSafeAreaInsets();
  const parentId = getParentId(item);
  const [folder, setFolder] = useState<FolderType | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  // start in the folder that contains the item
  useEffect(() => {
    if (parentId !== null) {
      getFolderInfo(parentId).then(setFolder);
    }
  }, [parentId]);

  const targetId = folder?.id ?? null;
  const targetName = folder ? folder.name : 'Bibliothèque';

  const handleMove = async () => {
    setIsMoving(true);
    await onMove(targetId);
  };

  return (
    <Modal
      animationType="slide"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom + spacing.lg,
        }}>
        <View style={styles.header}>
          <IconButton icon="close" label="Fermer" onPress={onClose} />
          <AppText variant="headline" numberOfLines={1} style={{flex: 1}}>
            Déplacer « {isFile(item) ? formatName(item.name) : item.name} »
          </AppText>
        </View>

        <ScrollView
          style={{flex: 1}}
          contentContainerStyle={{padding: spacing.lg, gap: spacing.sm}}>
          <AppText variant="overline" color="tertiary">
            Destination
          </AppText>
          <FolderBrowser
            folder={folder}
            onChange={setFolder}
            hiddenId={isFile(item) ? undefined : item.id}
          />
        </ScrollView>

        <Button
          title={
            targetId === parentId
              ? 'Déjà dans ce dossier'
              : `Déplacer dans « ${targetName} »`
          }
          icon="folderMove"
          loading={isMoving}
          disabled={targetId === parentId}
          onPress={handleMove}
          style={{marginHorizontal: spacing.lg}}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
});
