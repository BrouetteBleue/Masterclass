import React, {ComponentRef, useCallback, useRef, useState} from 'react';
import {ActivityIndicator, Alert, StyleSheet, Text, View} from 'react-native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {StackActions} from '@react-navigation/native';
import {FileExplorerStack} from '@/screens/HomeScreen';
import WebScreen from '@/screens/WebScreen';
import DownloadsScreen, {ClearDownloadsButton} from '@/screens/DownloadsScreen';
import {useActiveDownloadCount} from '@/functions/DownloadQueue';
import createFolder from '@/functions/Folders';
import {
  importFromFiles,
  importFromGallery,
  ImportResult,
} from '@/functions/Import';
import {useNavigationContext} from '@/hooks/useHeaderContext';
import {useRefreshContext} from '@/hooks/useRefreshHomeContext';
import ActionSheet from '@/components/ui/ActionSheet';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import EmptyState from '@/components/ui/EmptyState';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';
import TextField from '@/components/ui/TextField';
import AppText from '@/components/ui/AppText';
import {
  LibraryDragProvider,
  useBackHover,
  useLibraryDrag,
} from '@/components/LibraryDrag';
import {colors, radius, spacing, typography} from '@/theme';
import {IconName} from '@/theme/icons';

type RootTabParamList = {
  Home: undefined;
  Profile: undefined;
  Downloads: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

const tabIcon = (name: IconName) => {
  const TabIcon = ({color, size}: {color: string; size: number}) => (
    <Icon name={name} color={color} size={size} />
  );
  return TabIcon;
};

const CreateFolderDialog = ({onClose}: {onClose: () => void}) => {
  const {folderId} = useNavigationContext();
  const [folderName, setFolderName] = useState('');
  const {triggerRefresh} = useRefreshContext();

  // async function to handle Create button cause onPress can't be a promise
  const handleCreatePress = async () => {
    try {
      await createFolder(folderName.trim(), folderId || null);
      triggerRefresh();
      // if good close modal
      onClose();
    } catch (error) {
      console.log(error);
      Alert.alert(
        'Création impossible',
        error instanceof Error ? error.message : undefined,
      );
    }
  };

  return (
    <Dialog
      visible
      title="Nouveau dossier"
      onClose={onClose}
      actions={
        <>
          <Button title="Annuler" variant="ghost" onPress={onClose} />
          <Button
            title="Créer"
            onPress={handleCreatePress}
            disabled={!folderName.trim()}
          />
        </>
      }>
      <TextField
        autoFocus
        value={folderName}
        onChangeText={setFolderName}
        onSubmitEditing={handleCreatePress}
        placeholder="Nom du dossier"
        returnKeyType="done"
      />
    </Dialog>
  );
};

export const BottomTab = () => {
  const [menuVisible, setMenuVisible] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const {currentTitle, canGoBack, folderId} = useNavigationContext();
  const {triggerRefresh} = useRefreshContext();
  const activeDownloads = useActiveDownloadCount();

  // open a picker, copy the chosen media into the open folder, then refresh it
  const runImport = async (
    pick: (folderId: number | null) => Promise<ImportResult | null>,
  ) => {
    setMenuVisible(false);
    setIsImporting(true);
    try {
      const result = await pick(folderId);
      if (!result) {
        return; // picker closed
      }
      if (result.imported > 0) {
        triggerRefresh();
      }
      if (result.failed.length > 0) {
        Alert.alert(
          result.failed.length === 1
            ? 'Un fichier n’a pas pu être importé'
            : `${result.failed.length} fichiers n’ont pas pu être importés`,
          result.failed.join('\n'),
        );
      }
    } catch (error) {
      console.warn("Erreur lors de l'import:", error);
      Alert.alert(
        'Import impossible',
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <>
      <LibraryDragProvider>
        <Tab.Navigator
          screenOptions={{
            headerStyle: {backgroundColor: colors.background},
            headerShadowVisible: false,
            headerTitleAlign: 'left',
            headerTitleStyle: {...typography.title, color: colors.textPrimary},
            tabBarStyle: {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
            },
            tabBarActiveTintColor: colors.accent,
            tabBarInactiveTintColor: colors.textTertiary,
            tabBarLabelStyle: typography.caption,
          }}>
          <Tab.Screen
            name="Home"
            options={({navigation}) => ({
              title: currentTitle,
              tabBarLabel: 'Bibliothèque',
              tabBarIcon: tabIcon('library'),
              headerLeft: () =>
                canGoBack && <BackButton navigation={navigation} />,
              headerRight: () => (
                <IconButton
                  icon="add"
                  label="Ajouter"
                  variant="filled"
                  size={22}
                  onPress={() => setMenuVisible(true)}
                  style={{marginRight: spacing.lg}}
                />
              ),
            })}
            component={FileExplorerStack}
          />
          <Tab.Screen
            name="Profile"
            component={WebScreen}
            options={{
              headerShown: false,
              tabBarLabel: 'Explorer',
              tabBarIcon: tabIcon('explore'),
            }}
          />
          <Tab.Screen
            name="Downloads"
            component={DownloadsScreen}
            options={{
              title: 'Téléchargements',
              headerRight: ClearDownloadsButton,
              // the longest label: smaller on narrow screens rather than cut
              tabBarLabel: ({color}) => (
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  style={[typography.caption, {color}]}>
                  Téléchargements
                </Text>
              ),
              tabBarIcon: tabIcon('download'),
              tabBarBadge: activeDownloads || undefined,
              tabBarBadgeStyle: {
                backgroundColor: colors.accent,
                color: colors.onAccent,
                ...typography.caption,
              },
            }}
          />
          <Tab.Screen
            name="Settings"
            component={SettingsScreen}
            options={{
              title: 'Réglages',
              tabBarIcon: tabIcon('settings'),
            }}
          />
        </Tab.Navigator>
      </LibraryDragProvider>
      <ActionSheet
        visible={menuVisible}
        title="Ajouter à ce dossier"
        onClose={() => setMenuVisible(false)}
        options={[
          {
            label: 'Depuis Fichiers',
            icon: 'fileAdd',
            onPress: () => runImport(importFromFiles),
          },
          {
            label: 'Depuis la galerie',
            icon: 'photoLibrary',
            onPress: () => runImport(importFromGallery),
          },
          {
            label: 'Choisir plusieurs éléments',
            icon: 'selectAll',
            onPress: () => setMenuVisible(false),
          },
          {
            label: 'Créer un dossier',
            icon: 'folderAdd',
            onPress: () => {
              setMenuVisible(false);
              setModalVisible(true);
            },
          },
        ]}
      />
      {modalVisible && (
        <CreateFolderDialog onClose={() => setModalVisible(false)} />
      )}
      {isImporting && (
        <View style={styles.importToast} pointerEvents="none">
          <ActivityIndicator color={colors.accent} />
          <AppText variant="body">Import en cours…</AppText>
        </View>
      )}
    </>
  );
};

const BackButton = ({navigation}: {navigation: any}) => {
  // `navigation` est celle des onglets : il faut viser la pile de dossiers
  // et son écran ouvert, sinon aucun navigateur ne traite le retour.
  // Le titre et le dossier courant sont mis à jour par HomeScreen au focus.
  const handleGoBack = () => {
    const stackState = navigation
      .getState()
      .routes.find((route: {name: string}) => route.name === 'Home')?.state;

    if (stackState?.index > 0) {
      navigation.dispatch({
        ...StackActions.pop(),
        source: stackState.routes[stackState.index].key,
        target: stackState.key,
      });
    }
  };

  // a dragged item held over the arrow opens the parent folder
  const {registerBack} = useLibraryDrag();
  const isHovered = useBackHover();
  // a ref callback that never changes: React calls a new one at each render,
  // which would make the drag and drop measure the arrow again
  const goBack = useRef(handleGoBack);
  goBack.current = handleGoBack;
  const setArrowView = useCallback(
    (view: ComponentRef<typeof View> | null) =>
      registerBack(view, () => goBack.current()),
    [registerBack],
  );

  return (
    <View
      ref={setArrowView}
      collapsable={false}
      style={{marginLeft: spacing.sm}}>
      <IconButton
        icon="chevronLeft"
        label="Dossier parent"
        size={28}
        color={isHovered ? colors.accent : undefined}
        onPress={handleGoBack}
        style={
          isHovered && {
            backgroundColor: colors.accentSoft,
            transform: [{scale: 1.15}],
          }
        }
      />
    </View>
  );
};

const SettingsScreen = () => {
  return (
    <View style={{flex: 1, justifyContent: 'center'}}>
      <EmptyState
        icon="settings"
        title="Bientôt disponible"
        message="Les réglages de l'application arriveront ici."
      />
    </View>
  );
};

export default BottomTab;

const styles = StyleSheet.create({
  importToast: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 100, // above the tab bar
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
