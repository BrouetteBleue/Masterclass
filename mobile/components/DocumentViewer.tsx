// A document of the library, full screen: text edited in place, PDF pages
// drawn by the phone, office files converted to a page. Any of them can be
// opened in another app, which saves its changes into the library (Android).
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Modal,
  PixelRatio,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import WebView, {WebViewMessageEvent} from 'react-native-webview';
import AppText from '@/components/ui/AppText';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import IconButton from '@/components/ui/IconButton';
import {
  fileStamp,
  loadDocumentPage,
  openWithOtherApp,
  readTextFile,
  refreshFileInfo,
  saveTextFile,
  shareFile,
  TextContent,
} from '@/functions/Documents';
import Documents from '@/modules/documents';
import {colors, radius, spacing, typography} from '@/theme';
import {canPreview, getDocumentKind} from '@/utils/documents';
import {formatName, formatSize} from '@/utils/format';
import {getFileUri} from '@/utils/utils';

type DocumentViewerProps = {
  file: FileType | null; // null: closed
  onClose: () => void;
  onChanged: (file: FileType) => void; // saved here or in another app
};

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Ce fichier est illisible.';

// formats read better with letters of the same width
const MONOSPACED = [
  'csv',
  'tsv',
  'json',
  'log',
  'xml',
  'yaml',
  'yml',
  'ini',
  'html',
  'htm',
  'srt',
  'vtt',
];

export default function DocumentViewer({
  file,
  onClose,
  onChanged,
}: DocumentViewerProps) {
  return (
    <Modal
      visible={file !== null}
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      {file && (
        <Viewer
          key={file.id}
          file={file}
          onClose={onClose}
          onChanged={onChanged}
        />
      )}
    </Modal>
  );
}

function Viewer({
  file: initial,
  onClose,
  onChanged,
}: DocumentViewerProps & {file: FileType}) {
  const insets = useSafeAreaInsets();
  const [file, setFile] = useState(initial);
  const [version, setVersion] = useState(0); // +1: the file changed, read it again
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const kind = getDocumentKind(file.extension);

  // text being edited
  const [text, setText] = useState<TextContent | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [askSave, setAskSave] = useState(false);
  const isDirty = text !== null && draft !== text.text;
  const dirtyRef = useRef(isDirty);
  dirtyRef.current = isDirty;

  // a short message over the page, long enough to be read
  const show = useCallback((message: string) => {
    setNotice(message);
    setTimeout(
      () => setNotice(current => (current === message ? null : current)),
      Math.min(2000 + message.length * 50, 9000),
    );
  }, []);

  // another app saved the file while it was open: show the new version
  const stamp = useRef<string | null>(null);
  const fileRef = useRef(file);
  fileRef.current = file;
  const checkChanges = useCallback(async () => {
    const current = fileRef.current;
    const now = await fileStamp(current);
    if (stamp.current === null || now === stamp.current || dirtyRef.current) {
      return;
    }
    stamp.current = now;
    const updated = await refreshFileInfo(current);
    setFile(updated);
    setVersion(value => value + 1);
    onChanged(updated);
    show('Modifications de l’autre app chargées');
  }, [onChanged, show]);

  useEffect(() => {
    fileStamp(initial).then(value => {
      stamp.current = value;
    });
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        checkChanges().catch(error => console.warn('Fichier non relu', error));
      }
    });
    return () => subscription.remove();
  }, [initial, checkChanges]);

  useEffect(() => {
    if (kind !== 'text') {
      return;
    }
    readTextFile(file)
      .then(content => {
        setText(content);
        setDraft(content.text);
      })
      .catch(error => setProblem(errorText(error)));
  }, [kind, file, version]);

  const save = async () => {
    if (!text) {
      return false;
    }
    setSaving(true);
    try {
      const updated = await saveTextFile(file, draft, text.format);
      stamp.current = await fileStamp(updated);
      setFile(updated);
      setText({...text, text: draft});
      onChanged(updated);
      show('Enregistré');
      return true;
    } catch (error) {
      show(`Enregistrement impossible : ${errorText(error)}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const close = () => (isDirty ? setAskSave(true) : onClose());

  const openElsewhere = async () => {
    try {
      await openWithOtherApp(file);
      await checkChanges(); // back from the other app
    } catch (error) {
      show(errorText(error));
    }
  };

  const share = () => shareFile(file).catch(error => show(errorText(error)));

  const body = (() => {
    if (problem) {
      return <Unavailable message={problem} onOpen={openElsewhere} />;
    }
    if (kind === 'text') {
      return text ? (
        <TextBody
          file={file}
          content={text}
          draft={draft}
          onChange={setDraft}
        />
      ) : (
        <Loading />
      );
    }
    if (kind === 'pdf') {
      return <PdfBody key={version} file={file} onError={setProblem} />;
    }
    if (canPreview(file.extension)) {
      return <OfficeBody key={version} file={file} onError={setProblem} />;
    }
    return (
      <Unavailable
        message={`L’aperçu des fichiers .${file.extension.toLowerCase()} n’est pas possible dans l’app.`}
        onOpen={openElsewhere}
      />
    );
  })();

  return (
    <KeyboardAvoidingView
      style={[styles.screen, {paddingTop: insets.top}]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <IconButton icon="close" label="Fermer" onPress={close} />
        <View style={{flex: 1}}>
          <AppText variant="headline" numberOfLines={1}>
            {formatName(file.name)}
          </AppText>
          <AppText variant="caption" color="secondary">
            {file.extension.toUpperCase()} · {formatSize(file.size)}
            {isDirty ? ' · modifié' : ''}
          </AppText>
        </View>
        {isDirty && (
          <IconButton
            icon="save"
            label="Enregistrer"
            variant="accent"
            disabled={saving}
            onPress={save}
          />
        )}
        <IconButton
          icon="openInNew"
          label={
            Platform.OS === 'android'
              ? 'Modifier avec une autre app'
              : 'Ouvrir avec une autre app'
          }
          onPress={openElsewhere}
        />
        <IconButton icon="share" label="Partager" onPress={share} />
      </View>
      <View
        style={[
          styles.body,
          {paddingBottom: kind === 'text' ? 0 : insets.bottom},
        ]}>
        {body}
      </View>
      {notice && (
        <View
          style={[styles.notice, {bottom: insets.bottom + spacing.xl}]}
          pointerEvents="none">
          <AppText variant="label">{notice}</AppText>
        </View>
      )}
      <Dialog
        visible={askSave}
        title="Enregistrer les modifications ?"
        message="Sinon, elles seront perdues."
        onClose={() => setAskSave(false)}
        actions={
          <>
            <Button
              title="Ne pas enregistrer"
              variant="ghost"
              onPress={() => {
                setAskSave(false);
                onClose();
              }}
            />
            <Button
              title="Enregistrer"
              icon="save"
              loading={saving}
              onPress={async () => {
                if (await save()) {
                  setAskSave(false);
                  onClose();
                }
              }}
            />
          </>
        }
      />
    </KeyboardAvoidingView>
  );
}

function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

function Unavailable({message, onOpen}: {message: string; onOpen: () => void}) {
  return (
    <View style={[styles.center, {gap: spacing.lg, padding: spacing.xl}]}>
      <AppText color="secondary" style={{textAlign: 'center'}}>
        {message}
      </AppText>
      <Button
        title="Ouvrir avec une autre app"
        icon="openInNew"
        variant="secondary"
        onPress={onOpen}
      />
    </View>
  );
}

// ---------- text ----------

function TextBody({
  file,
  content,
  draft,
  onChange,
}: {
  file: FileType;
  content: TextContent;
  draft: string;
  onChange: (text: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const font = MONOSPACED.includes(file.extension.toLowerCase())
    ? {
        fontFamily: Platform.select({ios: 'Menlo', default: 'monospace'}),
        fontSize: 13,
        lineHeight: 19,
      }
    : typography.body;
  if (!content.editable) {
    return (
      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: insets.bottom + spacing.xl,
        }}>
        <AppText
          variant="caption"
          color="tertiary"
          style={{marginBottom: spacing.md}}>
          Ce texte est trop long pour être modifié ici : utilise une autre app.
        </AppText>
        <AppText selectable style={font}>
          {content.text}
        </AppText>
      </ScrollView>
    );
  }
  return (
    <TextInput
      value={draft}
      onChangeText={onChange}
      multiline
      scrollEnabled
      textAlignVertical="top"
      autoCorrect={false}
      autoCapitalize="none"
      spellCheck={false}
      placeholder="Fichier vide"
      placeholderTextColor={colors.textTertiary}
      selectionColor={colors.accent}
      style={[styles.editor, font, {paddingBottom: insets.bottom + spacing.xl}]}
    />
  );
}

// ---------- PDF ----------

const pdfPage = (sizes: [number, number][]) => `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=6">
<style>
  html, body { margin: 0; background: ${colors.background}; }
  #pages { padding: 8px 0 24px; }
  .page { position: relative; margin: 0 8px 8px; background: #fff; overflow: hidden; }
  .page img { display: block; width: 100%; height: 100%; }
  .page img:not([src]) { visibility: hidden; }
  .page.fail::after { content: 'Page illisible'; position: absolute; inset: 0;
    display: flex; align-items: center; justify-content: center; color: #6e6e73;
    font: 14px sans-serif; }
</style></head><body><div id="pages"></div>
<script>
  var sizes = ${JSON.stringify(sizes)};
  var pages = document.getElementById('pages');
  var post = function (message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); };
  sizes.forEach(function (size, index) {
    var page = document.createElement('div');
    page.className = 'page';
    page.style.aspectRatio = size[0] + ' / ' + size[1];
    page.dataset.index = index;
    page.appendChild(document.createElement('img'));
    pages.appendChild(page);
  });
  var asked = new Set();
  // pages close to the screen are asked; far ones are let go (memory)
  var near = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var index = +entry.target.dataset.index;
      if (entry.isIntersecting && !asked.has(index)) {
        asked.add(index);
        post({type: 'page', index: index});
      }
    });
  }, {rootMargin: '100% 0px'});
  var far = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var index = +entry.target.dataset.index;
      if (!entry.isIntersecting && asked.has(index)) {
        asked.delete(index);
        entry.target.firstChild.removeAttribute('src');
        post({type: 'drop', index: index});
      }
    });
  }, {rootMargin: '400% 0px'});
  Array.prototype.forEach.call(pages.children, function (page) {
    near.observe(page);
    far.observe(page);
  });
  window.setPage = function (index, data) {
    if (asked.has(index)) {
      pages.children[index].firstChild.src = 'data:image/jpeg;base64,' + data;
    }
  };
  window.failPage = function (index) { pages.children[index].classList.add('fail'); };
  var shown = -1;
  var tellPage = function () {
    var middle = window.innerHeight / 2;
    var index = Array.prototype.findIndex.call(pages.children, function (page) {
      var box = page.getBoundingClientRect();
      return box.bottom >= middle;
    });
    if (index !== -1 && index !== shown) {
      shown = index;
      post({type: 'current', index: index});
    }
  };
  window.addEventListener('scroll', tellPage, {passive: true});
  tellPage();
</script></body></html>`;

function PdfBody({
  file,
  onError,
}: {
  file: FileType;
  onError: (message: string) => void;
}) {
  const uri = getFileUri(file);
  const {width} = useWindowDimensions();
  const webView = useRef<WebView<object>>(null);
  const [sizes, setSizes] = useState<[number, number][] | null>(null);
  const [current, setCurrent] = useState(1);
  // pages asked by the page, drawn one at a time, the last asked first
  const queue = useRef<number[]>([]);
  const busy = useRef(false);
  const renderWidth = Math.min(
    Math.round(width * PixelRatio.get() * 1.25),
    2400,
  );

  useEffect(() => {
    if (!Documents) {
      onError('Lecture des PDF absente : recompile l’application.');
      return;
    }
    Documents.pdfInfo(uri)
      .then(info => setSizes(info.sizes))
      .catch(error => onError(errorText(error)));
    return () => {
      queue.current = [];
      Documents?.closePdf();
    };
  }, [uri, onError]);

  const pump = async (): Promise<void> => {
    const index = queue.current.pop();
    if (busy.current || index === undefined || !Documents) {
      if (index !== undefined) {
        queue.current.push(index);
      }
      return;
    }
    busy.current = true;
    try {
      const data = await Documents.renderPdfPage(uri, index, renderWidth);
      webView.current?.injectJavaScript(`setPage(${index}, "${data}"); true;`);
    } catch (error) {
      console.warn('Page du PDF illisible', index, error);
      webView.current?.injectJavaScript(`failPage(${index}); true;`);
    } finally {
      busy.current = false;
    }
    return pump();
  };

  const onMessage = (event: WebViewMessageEvent) => {
    const message = JSON.parse(event.nativeEvent.data) as {
      type: string;
      index: number;
    };
    if (message.type === 'page') {
      queue.current = [
        ...queue.current.filter(index => index !== message.index),
        message.index,
      ];
      pump();
    } else if (message.type === 'drop') {
      queue.current = queue.current.filter(index => index !== message.index);
    } else if (message.type === 'current') {
      setCurrent(message.index + 1);
    }
  };

  if (!sizes) {
    return <Loading />;
  }
  return (
    <View style={{flex: 1}}>
      <WebView
        ref={webView}
        source={{html: pdfPage(sizes)}}
        originWhitelist={['*']}
        onMessage={onMessage}
        style={{flex: 1, backgroundColor: colors.background}}
        setBuiltInZoomControls
        setDisplayZoomControls={false}
      />
      <View style={styles.pageCounter} pointerEvents="none">
        <AppText variant="caption">
          {current} / {sizes.length}
        </AppText>
      </View>
    </View>
  );
}

// ---------- office files ----------

function OfficeBody({
  file,
  onError,
}: {
  file: FileType;
  onError: (message: string) => void;
}) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    // the conversion blocks the JS thread: let the spinner show first
    const timer = setTimeout(() => {
      loadDocumentPage(file)
        .then(setHtml)
        .catch(error => {
          console.warn('Aperçu impossible', error);
          onError(errorText(error));
        });
    }, 50);
    return () => clearTimeout(timer);
  }, [file, onError]);

  if (!html) {
    return <Loading />;
  }
  return (
    <WebView
      source={{html}}
      originWhitelist={['*']}
      // the page is read, not browsed
      onShouldStartLoadWithRequest={request => request.url === 'about:blank'}
      style={{flex: 1, backgroundColor: colors.background}}
      setBuiltInZoomControls
      setDisplayZoomControls={false}
    />
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.background},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  body: {flex: 1},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  editor: {
    flex: 1,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  notice: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  pageCounter: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.sm,
    backgroundColor: colors.mediaOverlay,
  },
});
