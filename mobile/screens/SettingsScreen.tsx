// The settings: the browser (sign out of every site, close the tabs), the
// space taken, the server, and the texts of the app.
import React, {ReactNode, useCallback, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {EventRegister} from 'react-native-event-listeners';
import AppText from '@/components/ui/AppText';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import Icon from '@/components/ui/Icon';
import TextField from '@/components/ui/TextField';
import LegalDocumentView from '@/components/LegalDocumentView';
import {
  clearAppCache,
  getStorageInfo,
  isServerReachable,
  StorageInfo,
} from '@/functions/Settings';
import {closeAllTabs} from '@/functions/Windows';
import {BROWSER_DATA_CLEARED, CLOSE_ALL_TABS} from '@/hooks/useBrowserTabs';
import WebData from '@/modules/web-data';
import {colors, radius, spacing} from '@/theme';
import {IconName} from '@/theme/icons';
import {
  DEFAULT_API_URL,
  getApiUrl,
  normalizeApiUrl,
  setApiUrl,
} from '@/utils/config';
import {formatSize} from '@/utils/format';
import {LegalDocument, PRIVACY, TERMS} from '@/utils/legal';
import {expo} from '@/app.json';

const DONE_DELAY = 3000; // ms the confirmation of an action stays

type RowProps = {
  icon: IconName;
  title: string;
  detail?: string;
  danger?: boolean;
  busy?: boolean;
  onPress?: () => void;
  right?: ReactNode;
};

const Row = ({icon, title, detail, danger, busy, onPress, right}: RowProps) => (
  <Pressable
    onPress={onPress}
    disabled={!onPress || busy}
    accessibilityRole={onPress ? 'button' : undefined}
    style={({pressed}) => [styles.row, pressed && styles.rowPressed]}>
    <Icon name={icon} color={danger ? colors.danger : colors.textSecondary} />
    <View style={{flex: 1, gap: spacing.xxs}}>
      <AppText variant="bodyStrong" color={danger ? 'danger' : 'primary'}>
        {title}
      </AppText>
      {detail !== undefined && (
        <AppText variant="caption" color="tertiary">
          {detail}
        </AppText>
      )}
    </View>
    {busy ? <ActivityIndicator color={colors.textSecondary} /> : right}
  </Pressable>
);

const Section = ({title, children}: {title: string; children: ReactNode}) => (
  <View style={{gap: spacing.sm}}>
    <AppText variant="overline" color="tertiary" style={styles.sectionTitle}>
      {title}
    </AppText>
    <View style={styles.card}>{children}</View>
  </View>
);

type Confirm = 'signOut' | 'closeTabs' | 'server' | null;
type Server = 'unknown' | 'checking' | 'ok' | 'down';

export default function SettingsScreen() {
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null); // the action just made
  const [server, setServer] = useState<Server>('unknown');
  const [apiUrl, setApiUrlState] = useState(getApiUrl);
  const [draftUrl, setDraftUrl] = useState('');
  const [document, setDocument] = useState<LegalDocument | null>(null);

  const refreshStorage = useCallback(() => {
    getStorageInfo()
      .then(setStorage)
      .catch(error => console.warn('Stockage illisible', error));
  }, []);

  // the space changes with the downloads: read again on each visit
  useFocusEffect(refreshStorage);

  const run = async (name: string, action: () => Promise<void>) => {
    setBusy(name);
    try {
      await action();
      setDone(name);
      setTimeout(
        () => setDone(current => (current === name ? null : current)),
        DONE_DELAY,
      );
    } catch (error) {
      console.warn(`Réglage « ${name} » en échec`, error);
    } finally {
      setBusy(null);
    }
  };

  const signOut = () => {
    setConfirm(null);
    run('signOut', async () => {
      if (!WebData) {
        throw new Error('Module WebData absent : recompiler l’application');
      }
      await WebData.clearAll();
      EventRegister.emit(BROWSER_DATA_CLEARED);
    });
  };

  const closeTabs = () => {
    setConfirm(null);
    run('closeTabs', async () => {
      EventRegister.emit(CLOSE_ALL_TABS, await closeAllTabs());
    });
  };

  const clearCache = () =>
    run('cache', async () => {
      await clearAppCache();
      refreshStorage();
    });

  const checkServer = async () => {
    setServer('checking');
    setServer((await isServerReachable()) ? 'ok' : 'down');
  };

  const editServer = () => {
    setDraftUrl(apiUrl);
    setConfirm('server');
  };

  const saveServer = async (url: string | null) => {
    setConfirm(null);
    try {
      await setApiUrl(url);
    } catch (error) {
      console.warn('Adresse du serveur non enregistrée', error);
    }
    setApiUrlState(getApiUrl());
    checkServer();
  };

  const draftValid = normalizeApiUrl(draftUrl);

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="Navigateur">
          <Row
            icon="logout"
            title="Se déconnecter de tous les sites"
            detail={
              done === 'signOut'
                ? 'C’est fait : tu es déconnecté de tous les sites.'
                : 'Efface les cookies, les données et le cache des sites.'
            }
            danger
            busy={busy === 'signOut'}
            onPress={() => setConfirm('signOut')}
          />
          <Row
            icon="tabs"
            title="Fermer tous les onglets"
            detail={
              done === 'closeTabs'
                ? 'C’est fait : il reste un onglet vide.'
                : 'Garde un seul onglet, vide.'
            }
            busy={busy === 'closeTabs'}
            onPress={() => setConfirm('closeTabs')}
          />
        </Section>

        <Section title="Stockage">
          <Row
            icon="library"
            title="Bibliothèque"
            detail={
              storage
                ? `${formatSize(storage.librarySize)} · ${storage.files} fichier${storage.files > 1 ? 's' : ''}`
                : '…'
            }
          />
          <Row
            icon="storage"
            title="Espace libre sur le téléphone"
            detail={storage ? formatSize(storage.freeSpace) : '…'}
          />
          <Row
            icon="delete"
            title="Vider le cache"
            detail={
              done === 'cache'
                ? 'C’est fait.'
                : `${storage ? formatSize(storage.cacheSize) : '…'} : aperçus, formes d’onde, images et vidéos gardées pour aller plus vite. Ta bibliothèque n’est pas touchée.`
            }
            busy={busy === 'cache'}
            onPress={clearCache}
          />
        </Section>

        <Section title="Serveur">
          <Row
            icon="edit"
            title="Adresse du serveur"
            detail={
              apiUrl === DEFAULT_API_URL ? `${apiUrl} (par défaut)` : apiUrl
            }
            onPress={editServer}
            right={<Icon name="chevronRight" color={colors.textTertiary} />}
          />
          <Row
            icon="cloud"
            title="Tester la connexion"
            detail={
              server === 'ok'
                ? 'Le serveur répond.'
                : server === 'down'
                  ? 'Pas de réponse. Vérifie que le serveur tourne, que le téléphone est sur le même réseau Wi-Fi que le PC et que le pare-feu du PC laisse passer le port.'
                  : undefined
            }
            danger={server === 'down'}
            busy={server === 'checking'}
            onPress={checkServer}
          />
        </Section>

        <Section title="À propos">
          <Row
            icon="description"
            title="Conditions d’utilisation"
            onPress={() => setDocument(TERMS)}
            right={<Icon name="chevronRight" color={colors.textTertiary} />}
          />
          <Row
            icon="policy"
            title="Politique de confidentialité"
            onPress={() => setDocument(PRIVACY)}
            right={<Icon name="chevronRight" color={colors.textTertiary} />}
          />
          <Row icon="info" title="Version" detail={expo.version} />
        </Section>
      </ScrollView>

      <Dialog
        visible={confirm === 'signOut'}
        title="Se déconnecter de tous les sites ?"
        message="Les cookies et les données de tous les sites seront effacés : il faudra te reconnecter à tes comptes (YouTube, X…). Ta bibliothèque n’est pas touchée."
        onClose={() => setConfirm(null)}
        actions={
          <>
            <Button
              title="Annuler"
              variant="ghost"
              onPress={() => setConfirm(null)}
            />
            <Button
              title="Se déconnecter"
              variant="danger"
              icon="logout"
              onPress={signOut}
            />
          </>
        }
      />
      <Dialog
        visible={confirm === 'closeTabs'}
        title="Fermer tous les onglets ?"
        message="Il restera un seul onglet, vide."
        onClose={() => setConfirm(null)}
        actions={
          <>
            <Button
              title="Annuler"
              variant="ghost"
              onPress={() => setConfirm(null)}
            />
            <Button title="Fermer" icon="tabs" onPress={closeTabs} />
          </>
        }
      />
      <Dialog
        visible={confirm === 'server'}
        title="Adresse du serveur"
        message="Sur un vrai téléphone : l’adresse IP du PC qui fait tourner le serveur, sur le même réseau Wi-Fi, par exemple 192.168.1.34:3000."
        onClose={() => setConfirm(null)}
        actions={
          <>
            <Button
              title="Annuler"
              variant="ghost"
              onPress={() => setConfirm(null)}
            />
            <Button
              title="Enregistrer"
              disabled={!draftValid}
              onPress={() => saveServer(draftValid)}
            />
          </>
        }>
        <TextField
          value={draftUrl}
          onChangeText={setDraftUrl}
          placeholder={DEFAULT_API_URL}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          autoFocus
          onSubmitEditing={() => draftValid && saveServer(draftValid)}
        />
        {apiUrl !== DEFAULT_API_URL && (
          <Button
            title={`Revenir à ${DEFAULT_API_URL}`}
            variant="ghost"
            onPress={() => saveServer(null)}
            style={{alignSelf: 'flex-start'}}
          />
        )}
      </Dialog>
      <LegalDocumentView
        document={document}
        onClose={() => setDocument(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {padding: spacing.lg, gap: spacing.xl},
  sectionTitle: {paddingHorizontal: spacing.sm},
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 56,
  },
  rowPressed: {backgroundColor: colors.surfaceHighlight},
});
