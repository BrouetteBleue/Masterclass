import React, {useState} from 'react';
import {
  View,
  Text,
  Pressable,
  Alert,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  TextInput,
} from 'react-native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {StackActions} from '@react-navigation/native';
import {FileExplorerStack} from '@/screens/HomeScreen';
import WebScreen from '@/screens/WebScreen';
import PlayerBtn from '@/components/Buttons/PlayerBtn';
import createFolder from '@/functions/Folders';
import {useNavigationContext} from '@/hooks/useHeaderContext';
import {useRefreshContext} from '@/hooks/useRefreshHomeContext';

const screenHeight = Dimensions.get('screen').height;

type RootTabParamList = {
  Home: undefined;
  Profile: undefined;
  Settings: undefined;
};

interface MenuOptionProps {
  label: string;
  onPress: () => void;
  isLastOption?: boolean;
}

interface MenuOverlayProps {
  visible: boolean;
  onClose: () => void;
  createFolder: () => void;
}

const Tab = createBottomTabNavigator<RootTabParamList>();

const HeaderButton = ({onOpen}: {onOpen: () => void}) => {
  return (
    <PlayerBtn
      onPress={onOpen}
      size={30}
      svgPaths={[
        'M6 10c-1.1 0-2 .9-2 2s.9 2 2 2s2-.9 2-2s-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2s2-.9 2-2s-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2s2-.9 2-2s-.9-2-2-2z',
      ]}
      style={{marginRight: 20, borderRadius: 100}}
      fill="red"
    />
  );
};

const MenuOption = ({label, onPress, isLastOption}: MenuOptionProps) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.menuOption, isLastOption && styles.lastMenuOption]}>
      <Text style={styles.menuText}>{label}</Text>
    </TouchableOpacity>
  );
};

const MenuOverlay = ({visible, onClose, createFolder}: MenuOverlayProps) => {
  if (!visible) return null;

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={onClose}
      style={styles.overlay}>
      <View style={styles.menuContainer}>
        <MenuOption label="Ajouter depuis Fichiers" onPress={onClose} />
        <MenuOption label="Ajouter depuis la galerie" onPress={onClose} />
        <MenuOption label="Choisir plusieurs éléments" onPress={onClose} />
        <MenuOption
          label="Créer un dossier"
          onPress={createFolder}
          isLastOption
        />
      </View>

      <View style={styles.menuContainer}>
        <MenuOption label="Annuler" onPress={onClose} isLastOption />
      </View>
    </TouchableOpacity>
  );
};

const ModalCreateDirectory = ({onClose}: {onClose: () => void}) => {
  const {folderId} = useNavigationContext();
  const [folderName, setFolderName] = useState('');
  const {triggerRefresh} = useRefreshContext();
  console.log('id du dossier de création : ' + folderId);

  // async function to handle Create button cause onPress can't be a promise
  const handleCreatePress = async () => {
    try {
      console.log(folderName);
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
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
      }}>
      <View
        style={{
          backgroundColor: '#fff',
          width: '70%',
          borderRadius: 10,
          justifyContent: 'center',
          alignItems: 'center',
          paddingTop: 30,
          marginBottom: 200,
        }}>
        <Text style={{fontSize: 20, fontWeight: 'bold', marginBottom: 20}}>
          Créer un dossier
        </Text>
        <TextInput
          autoFocus={true}
          onChangeText={setFolderName}
          placeholder="Nom du dossier"
          style={{
            borderWidth: 1,
            borderColor: '#ccc',
            padding: 10,
            width: '90%',
            marginBottom: 20,
          }}
        />
        <View style={{flexDirection: 'row', width: '100%'}}>
          <Pressable
            style={{
              backgroundColor: '#ccc',
              padding: 10,
              width: '50%',
              borderBottomLeftRadius: 10,
              borderRightWidth: 1,
              borderColor: 'white',
            }}
            onPress={onClose}>
            <Text style={{textAlign: 'center'}}>Annuler</Text>
          </Pressable>
          <Pressable
            style={{
              backgroundColor: '#ccc',
              padding: 10,
              width: '50%',
              borderBottomRightRadius: 10,
            }}
            onPress={handleCreatePress}>
            <Text style={{textAlign: 'center'}}>Créer</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

export const BottomTab = () => {
  const [menuVisible, setMenuVisible] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  // const { currentTitle , setCurrentTitle } = useCurrentTitle();
  const {currentTitle, canGoBack} = useNavigationContext();

  const closeAll = () => {
    setModalVisible(false);
    setMenuVisible(false);
  };

  return (
    <>
      <Tab.Navigator>
        <Tab.Screen
          name="Home"
          options={({navigation}) => ({
            title: currentTitle,
            headerLeft: () =>
              canGoBack && <BackButton navigation={navigation} />,
            headerRight: () => (
              <HeaderButton onOpen={() => setMenuVisible(true)} />
            ),
          })}
          component={FileExplorerStack}
        />

        {/* </Tab.Screen> */}
        <Tab.Screen
          name="Profile"
          component={WebScreen}
          options={{headerShown: false}}
        />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
      <MenuOverlay
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        createFolder={() => setModalVisible(true)}
      />
      {modalVisible && <ModalCreateDirectory onClose={closeAll} />}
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
    <PlayerBtn
      onPress={handleGoBack}
      size={30}
      svgPaths={['M11.67 3.87L9.9 2.1L0 12l9.9 9.9l1.77-1.77L3.54 12z']}
      style={{borderRadius: 100, marginLeft: 20}}
      fill="#2F7CF6"
    />
  );
};

const SettingsScreen = () => {
  return (
    <View style={{flex: 1, alignItems: 'center', justifyContent: 'center'}}>
      <Text> settings </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    width: '100%',
    height: screenHeight,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingBottom: 20,
  },
  menuContainer: {
    backgroundColor: '#fff',
    marginBottom: 10,
    paddingVertical: 10,
    // paddingHorizontal: 10,
    width: '95%',
    borderRadius: 10,
  },
  menuOption: {
    paddingTop: 15,
    backgroundColor: 'white',
    borderBottomColor: '#ccc',
    borderBottomWidth: 1,
    height: 50,
  },
  menuText: {
    fontSize: 18,
    textAlign: 'center',
    color: 'red',
  },
  lastMenuOption: {
    borderBottomWidth: 0,
  },
});

export default BottomTab;
