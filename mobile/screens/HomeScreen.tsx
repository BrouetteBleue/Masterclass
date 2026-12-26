import {
  LayoutAnimation,
  LayoutRectangle,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import React, {
  ComponentRef,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import DocumentViewer from '@/components/DocumentViewer';
import FileThumbnail from '@/components/FileThumnail';
import {createStackNavigator, StackScreenProps} from '@react-navigation/stack';
import {useCurrentUrl} from '@/hooks/useCurrentUrlContext';
import {useNavigationContext} from '@/hooks/useHeaderContext';
import {useFocusEffect} from '@react-navigation/native';
import {fetchFiles} from '@/functions/Files';
import {useRefreshContext} from '@/hooks/useRefreshHomeContext';
import {isDocument} from '@/utils/documents';
import {isFile, isAudioFile} from '@/utils/utils';
import {FocussedFileType} from '@/utils/constants';
import {useFocussedFile} from '@/hooks/useFocussedFile';
import {
  DragPreview,
  GridController,
  Rect,
  useLibraryDrag,
} from '@/components/LibraryDrag';
import {EventRegister} from 'react-native-event-listeners';
import AppText from '@/components/ui/AppText';
import EmptyState from '@/components/ui/EmptyState';
import {colors, spacing} from '@/theme';

const keyOf = (item: FileType | FolderType) =>
  `${isFile(item) ? 'file' : 'folder'}-${item.id}`;

type GridCellProps = {
  item: FileType | FolderType;
  hidden: boolean;
  isDropTarget: boolean;
  onSelect: (item: FileType | FolderType, param: string) => void;
  onLongPress: (
    item: FileType | FolderType,
    type: FocussedFileType,
    point: {x: number; y: number},
  ) => void;
  onPressOut: () => void;
  onCellLayout: (key: string, layout: LayoutRectangle) => void;
};

// one thumbnail of the grid, in a view that the drag and drop can measure
const GridCell = memo(function GridCell({
  item,
  hidden,
  isDropTarget,
  onSelect,
  onLongPress,
  onPressOut,
  onCellLayout,
}: GridCellProps) {
  return (
    <View
      style={hidden && styles.hidden}
      onLayout={event => onCellLayout(keyOf(item), event.nativeEvent.layout)}>
      <FileThumbnail
        data={item}
        isDropTarget={isDropTarget}
        onSelect={(_, param) => onSelect(item, param)}
        onLongPress={onLongPress}
        onPressOut={onPressOut}
      />
    </View>
  );
});

type FileExplorerParamList = {
  FileExplorer: {folder: number; title: string} | undefined;
};

const Stack = createStackNavigator<FileExplorerParamList>();

export const FileExplorerStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        // presentation: 'modal',
      }}>
      <Stack.Screen name="FileExplorer" component={HomeScreen} />
    </Stack.Navigator>
  );
};

export const HomeScreen = ({
  navigation,
  route,
}: StackScreenProps<FileExplorerParamList>) => {
  const {setCurrentUrl, setData} = useCurrentUrl();
  const {setCurrentTitle, setCanGoBack, setFolderId} = useNavigationContext();
  const {refresh, triggerRefresh} = useRefreshContext();
  const {setFocussedFile} = useFocussedFile();
  // Each folder keeps its own list: the stack keeps the screens of the folders
  // above it in memory, so coming back shows the list at once, then refreshes it.
  // null until the first answer, so the empty state does not flash.
  const [items, setItems] = useState<(FileType | FolderType)[] | null>(null);
  const itemsRef = useRef(items); // read on focus, outside the memoised callback
  itemsRef.current = items;

  const handleFolderPress = (id: number, subFolderName: string) => {
    console.log('Folder Pressed:', id, subFolderName);
    setCurrentTitle(subFolderName);
    setCanGoBack(true);
    setFolderId(id);
    navigation.push('FileExplorer', {folder: id, title: subFolderName});
  };

  // a document opens in the viewer, a sound or a video in the player
  const [openDocument, setOpenDocument] = useState<FileType | null>(null);
  const handleFilePress = (id: number, url: string) => {
    const extension = url.split('.').pop() ?? '';
    const file = itemsRef.current?.find(
      (item): item is FileType => isFile(item) && item.id === id,
    );
    if (file && isDocument(extension)) {
      setOpenDocument(file);
      return;
    }
    setCurrentUrl(url, id, isAudioFile(extension));
  };

  // --- drag and drop: this screen describes its grid to LibraryDrag ---
  const drag = useLibraryDrag();
  const folderId = route.params?.folder ?? null;
  const [preview, setPreview] = useState<DragPreview | null>(null);
  const previewRef = useRef(preview);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const maxScrollY = useRef(0); // content height minus visible height
  const contentHeight = useRef(0);
  const viewportHeight = useRef(0);
  const updateMaxScroll = () => {
    maxScrollY.current = Math.max(
      0,
      contentHeight.current - viewportHeight.current,
    );
  };
  const viewportRef = useRef<ComponentRef<typeof View>>(null);
  // where each cell is in its grid, kept up to date by onLayout: measuring
  // hundreds of views when an item is lifted would take a second
  const cellLayouts = useRef(new Map<string, LayoutRectangle>());
  const folderGridRef = useRef<ComponentRef<typeof View>>(null);
  const fileGridRef = useRef<ComponentRef<typeof View>>(null);

  const controller = useMemo<GridController>(() => {
    const measureView = (view?: ComponentRef<typeof View> | null) =>
      new Promise<Rect>(resolve => {
        if (!view) {
          resolve({x: 0, y: 0, width: 0, height: 0});
          return;
        }
        view.measureInWindow((x, y, width, height) =>
          resolve({x, y, width, height}),
        );
      });
    // cells in the window: their grid in the window plus their place in it
    const rectsOf = (list: (FileType | FolderType)[], grid: Rect) =>
      list.map(item => {
        const cell = cellLayouts.current.get(keyOf(item));
        return cell
          ? {...cell, x: grid.x + cell.x, y: grid.y + cell.y}
          : {x: 0, y: 0, width: 0, height: 0};
      });

    return {
      folderId,
      getItems: () => itemsRef.current ?? [],
      measure: async () => {
        const list = itemsRef.current ?? [];
        const [folderGrid, fileGrid, viewport] = await Promise.all([
          measureView(folderGridRef.current),
          measureView(fileGridRef.current),
          measureView(viewportRef.current),
        ]);
        return {
          folders: rectsOf(
            list.filter(item => !isFile(item)),
            folderGrid,
          ),
          files: rectsOf(list.filter(isFile), fileGrid),
          viewport,
          scrollY: scrollY.current,
        };
      },
      getScrollY: () => scrollY.current,
      // Android sends no scroll event for this scroll: keep the offset here
      scrollTo: y => {
        const clamped = Math.min(Math.max(0, y), maxScrollY.current);
        scrollRef.current?.scrollTo({y: clamped, animated: false});
        scrollY.current = clamped;
      },
      setPreview: next => {
        const previous = previewRef.current;
        // the other items slide to their new place
        if (
          previous?.size &&
          next?.size &&
          (previous.gap !== next.gap ||
            previous.hoveredFolderId !== next.hoveredFolderId)
        ) {
          LayoutAnimation.configureNext(
            LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'),
          );
        }
        previewRef.current = next;
        setPreview(next);
      },
      setItems: next => {
        setItems(next);
        setData(next);
      },
    };
    // setItems and setData are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folderId]);

  // the folder on screen is the one that receives a dragged item
  useEffect(() => {
    const onFocus = () => drag.register(controller);
    const onBlur = () => drag.unregister(controller);
    if (navigation.isFocused()) {
      onFocus();
    }
    const removeFocus = navigation.addListener('focus', onFocus);
    const removeBlur = navigation.addListener('blur', onBlur);
    return () => {
      removeFocus();
      removeBlur();
      onBlur();
    };
  }, [drag, controller, navigation]);

  useFocusEffect(
    useCallback(() => {
      const route = navigation.getState().routes[navigation.getState().index];
      setCurrentTitle(route.params?.title || 'Bibliothèque'); // set title

      // determine if back button should be shown
      setCanGoBack(navigation.getState().index > 0);

      const folder = route.params?.folder ?? null;
      setFolderId(folder);

      // the player's list follows the folder on screen
      if (itemsRef.current) {
        setData(itemsRef.current);
      }

      // refresh in the background; ignore the result if the folder was left
      const request = new AbortController();
      fetchFiles(folder, 'all')
        .then(result => {
          if (!request.signal.aborted) {
            setItems(result);
            setData(result);
          }
        })
        .catch(err => {
          console.log(err);
        });

      return () => request.abort();
    }, [navigation, refresh]),
  );

  useEffect(() => {
    const listener = EventRegister.addEventListener('refreshHome', () => {
      console.log('refreshHome');
      triggerRefresh();
    });

    // remove listener when component unmounts
    return () => {
      if (typeof listener === 'string') {
        EventRegister.removeEventListener(listener);
      }
    };
  }, []);

  const data = items ?? [];
  const folders = data.filter(item => !isFile(item));
  const files = data.filter(isFile);

  // Handlers that never change, so that a cell only re-renders when its own
  // props change: during a drag, the grid re-renders at each move of the hole.
  const latest = useRef({
    handleFilePress,
    handleFolderPress,
    drag,
    controller,
    setFocussedFile,
  });
  latest.current = {
    handleFilePress,
    handleFolderPress,
    drag,
    controller,
    setFocussedFile,
  };
  const handleSelect = useCallback(
    (item: FileType | FolderType, param: string) => {
      // a file gives its url, a folder its name
      if (isFile(item)) {
        latest.current.handleFilePress(item.id, param);
      } else {
        latest.current.handleFolderPress(item.id, param);
      }
    },
    [],
  );
  // hold an item: release to open its menu, or move to drag it
  const handleLongPress = useCallback(
    (
      item: FileType | FolderType,
      type: FocussedFileType,
      point: {x: number; y: number},
    ) => {
      const {
        drag: library,
        controller: grid,
        setFocussedFile: open,
      } = latest.current;
      library.lift(grid, item, type, point, () => open(item, type));
    },
    [],
  );
  const handleCellLayout = useCallback(
    (key: string, layout: LayoutRectangle) => {
      cellLayouts.current.set(key, layout);
    },
    [],
  );

  // hidden: the dragged item, kept mounted (it owns the touch) but out of the
  // grid, which closes up as if it had left
  const renderItem = (item: FileType | FolderType, hidden = false) => (
    <GridCell
      key={keyOf(item)}
      item={item}
      hidden={hidden}
      isDropTarget={!isFile(item) && preview?.hoveredFolderId === item.id}
      onSelect={handleSelect}
      onLongPress={handleLongPress}
      onPressOut={drag.release}
      onCellLayout={handleCellLayout}
    />
  );

  // the cells of a section: during a drag, without the dragged item and with
  // a hole where it would go
  const renderSection = (
    section: 'folders' | 'files',
    list: (FileType | FolderType)[],
  ) => {
    if (!preview?.size || preview.section !== section) {
      return list.map(item => renderItem(item));
    }
    const gap = <View key="gap" style={preview.size} />;
    const others = list.filter(item => keyOf(item) !== keyOf(preview.item));
    const gapIndex =
      preview.gap === null ? -1 : Math.min(preview.gap, others.length);
    const beforeGap = others[gapIndex] ? keyOf(others[gapIndex]) : null;
    const cells = list.flatMap(item => [
      ...(keyOf(item) === beforeGap ? [gap] : []),
      renderItem(item, keyOf(item) === keyOf(preview.item)),
    ]);
    if (gapIndex === others.length) {
      cells.push(gap); // after the last one
    }
    return cells;
  };
  const folderCells = renderSection('folders', folders);
  const fileCells = renderSection('files', files);

  return (
    <View
      ref={viewportRef}
      collapsable={false}
      style={{flex: 1, backgroundColor: colors.background}}>
      <ScrollView
        ref={scrollRef}
        style={{flex: 1}}
        scrollEnabled={!preview}
        onScroll={event => {
          scrollY.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        onLayout={event => {
          viewportHeight.current = event.nativeEvent.layout.height;
          updateMaxScroll();
        }}
        onContentSizeChange={(_, height) => {
          contentHeight.current = height;
          updateMaxScroll();
        }}
        contentContainerStyle={styles.content}>
        {items && items.length === 0 && !preview && (
          <EmptyState
            icon="library"
            title="Ce dossier est vide"
            message="Télécharge un média depuis l'onglet Explorer, ou ajoute des fichiers et des dossiers avec le bouton + en haut."
          />
        )}
        {folderCells.length > 0 && (
          <View style={styles.section}>
            <AppText variant="overline" color="tertiary">
              Dossiers
            </AppText>
            <View
              ref={folderGridRef}
              style={[styles.grid, {rowGap: spacing.md}]}>
              {folderCells}
            </View>
          </View>
        )}
        {fileCells.length > 0 && (
          <View style={styles.section}>
            <AppText variant="overline" color="tertiary">
              Fichiers · {files.length}
            </AppText>
            <View ref={fileGridRef} style={[styles.grid, {rowGap: spacing.xl}]}>
              {fileCells}
            </View>
          </View>
        )}
      </ScrollView>
      <DocumentViewer
        file={openDocument}
        onClose={() => setOpenDocument(null)}
        onChanged={triggerRefresh}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: 160, // room for the reduced player
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
  hidden: {
    position: 'absolute',
    opacity: 0,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.md,
  },
});
