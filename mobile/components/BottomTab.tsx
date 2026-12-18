import React, {useState} from 'react';
import {Alert, View} from 'react-native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {StackActions} from '@react-navigation/native';
import {FileExplorerStack} from '@/screens/HomeScreen';
import WebScreen from '@/screens/WebScreen';
import createFolder from '@/functions/Folders';
import {useNavigationContext} from '@/hooks/useHeaderContext';
import {useRefreshContext} from '@/hooks/useRefreshHomeContext';
import ActionSheet from '@/components/ui/ActionSheet';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import EmptyState from '@/components/ui/EmptyState';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';
import TextField from '@/components/ui/TextField';
import {colors, spacing, typography} from '@/theme';
import {IconName} from '@/theme/icons';

type RootTabParamList = {
  Home: undefined;
  Profile: undefined;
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
  const {currentTitle, canGoBack} = useNavigationContext();

  return (
    <>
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
          name="Settings"
          component={SettingsScreen}
          options={{
            title: 'Réglages',
            tabBarIcon: tabIcon('settings'),
          }}
        />
      </Tab.Navigator>
      <ActionSheet
        visible={menuVisible}
        title="Ajouter à ce dossier"
        onClose={() => setMenuVisible(false)}
        options={[
          {
            label: 'Depuis Fichiers',
            icon: 'fileAdd',
            onPress: () => setMenuVisible(false),
          },
          {
            label: 'Depuis la galerie',
            icon: 'photoLibrary',
            onPress: () => setMenuVisible(false),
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

  return (
    <IconButton
      icon="chevronLeft"
      label="Dossier parent"
      size={28}
      onPress={handleGoBack}
      style={{marginLeft: spacing.sm}}
    />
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
