// Drag and drop of the library, in the spirit of the home screen of iOS.
//
// Holding an item lifts it: the thumbnail itself grows a little and follows the
// finger. The grid closes up as if the item had left it, and a hole opens where
// the finger is, to put the item back at another place. Over a folder, the folder
// lights up and releasing puts the item inside (a folder over a folder must stay
// still for a moment, else it only changes places). Held over the back arrow,
// the parent folder opens and the drag goes on there. Releasing without moving
// opens the menu of the item, as before.
//
// The provider wraps the whole library tab (header included), so the drag lives
// on while the folder screens change. The folder on screen describes its grid
// through a GridController.
import React, {
  ComponentRef,
  createContext,
  ReactNode,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Alert,
  Animated,
  Easing,
  GestureResponderEvent,
  StyleSheet,
  Vibration,
  View,
} from 'react-native';
import {EventRegister} from 'react-native-event-listeners';
import FileThumbnail from '@/components/FileThumnail';
import {moveItem, saveOrder} from '@/functions/Move';
import {FocussedFileType} from '@/utils/constants';
import {isFile} from '@/utils/utils';
import {spacing} from '@/theme';

type ViewRef = ComponentRef<typeof View>;
type Point = {x: number; y: number};
export type Rect = {x: number; y: number; width: number; height: number};
export type Section = 'folders' | 'files';
type Item = FileType | FolderType;

// how the folder on screen draws its grid during a drag
export type DragPreview = {
  item: Item;
  section: Section;
  gap: number | null; // index of the hole in the section, without the item
  size: {width: number; height: number} | null; // null until measured
  hoveredFolderId: number | null; // folder that would receive the item
};

// what the folder on screen tells about its grid
export type GridLayout = {
  folders: Rect[]; // in the window, in the order of the list
  files: Rect[];
  viewport: Rect; // the scrolling area
  scrollY: number; // scroll offset when measured
};

export type GridController = {
  folderId: number | null;
  getItems: () => Item[];
  measure: () => Promise<GridLayout>;
  getScrollY: () => number;
  scrollTo: (y: number) => void;
  setPreview: (preview: DragPreview | null) => void;
  setItems: (items: Item[]) => void; // shown at once, before the database answers
};

type Drag = {
  item: Item;
  type: FocussedFileType;
  section: Section;
  openMenu: () => void;
  start: Point; // finger when lifted
  finger: Point;
  grab: Point; // finger minus the top left corner of the item
  isMoving: boolean;
  layout: GridLayout | null; // of the folder on screen
  gap: number | null;
  hoveredFolderId: number | null;
  size: {width: number; height: number} | null;
};

const DRAG_DISTANCE = 8; // dp the finger moves before a held item is dragged
const LIFT_SCALE = 1.06;
const HOVER_SCALE = 0.6; // over a folder
const FOLDER_DWELL = 500; // ms a folder stays over a folder to go inside
const PLACE_DWELL = 200; // ms over the side of a folder to take its place
const BACK_DWELL = 600; // ms over the back arrow to open the parent folder
const EDGE = 72; // dp from the top or bottom of the grid where it scrolls
const MAX_SCROLL_SPEED = 14; // dp per frame

const contains = (rect: Rect, {x, y}: Point) =>
  x >= rect.x &&
  x <= rect.x + rect.width &&
  y >= rect.y &&
  y <= rect.y + rect.height;

const sameItem = (a: Item, b: Item) => isFile(a) === isFile(b) && a.id === b.id;

const sectionOf = (item: Item): Section => (isFile(item) ? 'files' : 'folders');

type DragApi = {
  register: (controller: GridController) => void;
  unregister: (controller: GridController) => void;
  lift: (
    controller: GridController,
    item: Item,
    type: FocussedFileType,
    point: Point,
    openMenu: () => void,
  ) => void;
  release: () => void; // the finger left the item without dragging it
  registerBack: (view: ViewRef | null, goBack: () => void) => void;
};

const DragContext = createContext<DragApi | null>(null);
const BackHoverContext = createContext(false);

export const useLibraryDrag = () => {
  const api = useContext(DragContext);
  if (!api) {
    throw new Error('useLibraryDrag needs a LibraryDragProvider');
  }
  return api;
};

// true while a dragged item waits over the back arrow
export const useBackHover = () => useContext(BackHoverContext);

export const LibraryDragProvider = ({children}: {children: ReactNode}) => {
  const containerRef = useRef<ViewRef>(null);
  const origin = useRef<Point>({x: 0, y: 0}); // provider in the window
  const controller = useRef<GridController | null>(null);
  const drag = useRef<Drag | null>(null);
  const back = useRef<{
    view: ViewRef;
    goBack: () => void;
    rect: Rect | null; // measured when a drag starts or changes folder
  } | null>(null);

  const measureBack = () => {
    const current = back.current;
    current?.view.measureInWindow((x, y, width, height) => {
      if (back.current === current) {
        current.rect = {x, y, width, height};
      }
    });
  };
  const folderTimer = useRef<{
    key: string; // what happens when it fires: enter-<id> or place-<id>
    timer: ReturnType<typeof setTimeout>;
  }>(null);
  const backTimer = useRef<ReturnType<typeof setTimeout>>(null);
  // after going up, the finger leaves the arrow before it can go up again
  const backArmed = useRef(true);
  const scrollFrame = useRef<number>(null);

  // the lifted thumbnail
  const [ghost, setGhost] = useState<{
    item: Item;
    rect: Rect;
    grab: Point;
  } | null>(null);
  const position = useRef(new Animated.ValueXY()).current;
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const [backHovered, setBackHovered] = useState(false);
  const wasOverFolder = useRef(false);

  // --- grid of the folder on screen -------------------------------------

  // rects of the section in the window now, with a last one after them for an
  // item that comes from another folder
  const slotsOf = (section: Section): Rect[] => {
    const current = drag.current;
    const grid = controller.current;
    if (!current?.layout || !grid) {
      return [];
    }
    const {layout} = current;
    const shift = grid.getScrollY() - layout.scrollY;
    const rects = layout[section].map(rect => ({...rect, y: rect.y - shift}));
    const isForeign = !grid
      .getItems()
      .some(item => sameItem(item, current.item));
    if (current.section !== section || !isForeign) {
      return rects;
    }
    const last = rects[rects.length - 1];
    if (!last) {
      return []; // empty section: anywhere in the grid, see findGap
    }
    const columnGap = spacing.md;
    const first = rects[0];
    const isLeft = Math.abs(last.x - first.x) < 1;
    const next = isLeft
      ? {...last, x: last.x + last.width + columnGap}
      : {
          ...last,
          x: first.x,
          y:
            last.y +
            last.height +
            (section === 'files' ? spacing.xl : spacing.md),
        };
    return [...rects, next];
  };

  const findGap = (point: Point): number | null => {
    const current = drag.current!;
    const slots = slotsOf(current.section);
    if (slots.length === 0) {
      // nothing of this kind here: the item goes first
      return current.layout && contains(current.layout.viewport, point)
        ? 0
        : null;
    }
    const index = slots.findIndex(rect => contains(rect, point));
    if (index !== -1) {
      return index;
    }
    // between two cells: keep the hole; out of the section: close it
    const top = Math.min(...slots.map(rect => rect.y)) - spacing.md;
    const bottom =
      Math.max(...slots.map(rect => rect.y + rect.height)) + spacing.xl;
    return point.y >= top && point.y <= bottom ? current.gap : null;
  };

  // folders of the grid that can receive the item, with their rect
  const folderTargets = () => {
    const current = drag.current;
    const grid = controller.current;
    if (!current || !grid) {
      return [];
    }
    const folders = grid
      .getItems()
      .filter((item): item is FolderType => !isFile(item));
    const rects = slotsOf('folders');
    // a folder dragged in its own grid leaves a hole: rects follow the preview
    const shown = folders.filter(folder => !sameItem(folder, current.item));
    if (current.section === 'folders' && current.gap !== null) {
      const cells: (FolderType | null)[] = [...shown];
      cells.splice(current.gap, 0, null);
      return cells
        .map((folder, index) => ({folder, rect: rects[index]}))
        .filter(
          (target): target is {folder: FolderType; rect: Rect} =>
            target.folder !== null && target.rect !== undefined,
        );
    }
    return folders
      .map((folder, index) => ({folder, rect: rects[index]}))
      .filter(
        target =>
          target.rect !== undefined && !sameItem(target.folder, current.item),
      );
  };

  const publish = () => {
    const current = drag.current;
    if (!current) {
      return;
    }
    controller.current?.setPreview({
      item: current.item,
      section: current.section,
      gap: current.hoveredFolderId === null ? current.gap : null,
      size: current.size,
      hoveredFolderId: current.hoveredFolderId,
    });

    // over a folder, the thumbnail shrinks so that the folder stays visible
    const isOverFolder = current.hoveredFolderId !== null;
    if (isOverFolder !== wasOverFolder.current) {
      wasOverFolder.current = isOverFolder;
      Animated.parallel([
        Animated.spring(scale, {
          toValue: isOverFolder ? HOVER_SCALE : LIFT_SCALE,
          friction: 7,
          useNativeDriver: false,
        }),
        Animated.timing(opacity, {
          toValue: isOverFolder ? 0.8 : 1,
          duration: 150,
          useNativeDriver: false,
        }),
      ]).start();
    }
  };

  const clearFolderTimer = () => {
    if (folderTimer.current) {
      clearTimeout(folderTimer.current.timer);
      folderTimer.current = null;
    }
  };

  const clearBackTimer = () => {
    if (backTimer.current) {
      clearTimeout(backTimer.current);
      backTimer.current = null;
    }
    setBackHovered(false);
  };

  const goBack = () => {
    clearBackTimer();
    const current = drag.current;
    if (!current || !back.current) {
      return;
    }
    controller.current?.setPreview(null);
    controller.current = null;
    current.layout = null;
    current.gap = null;
    current.hoveredFolderId = null;
    Vibration.vibrate(10);
    backArmed.current = false;
    back.current.goBack(); // the parent registers itself when it gets the focus
  };

  // what is under the finger
  const update = () => {
    const current = drag.current;
    if (!current) {
      return;
    }
    const point = current.finger;

    // back arrow: wait a moment, then open the parent folder
    const backRect = back.current?.rect;
    const isOverBack = !!backRect && contains(backRect, point);
    if (!isOverBack) {
      backArmed.current = true;
    }
    if (
      isOverBack &&
      backArmed.current &&
      !backTimer.current &&
      current.isMoving
    ) {
      setBackHovered(true);
      backTimer.current = setTimeout(goBack, BACK_DWELL);
    } else if (!isOverBack && backTimer.current) {
      clearBackTimer();
    }

    if (!current.layout) {
      return;
    }

    const before = `${current.gap}|${current.hoveredFolderId}`;
    const target = folderTargets().find(({rect}) => contains(rect, point));

    if (target && current.section === 'files') {
      // a media goes into a folder at once
      current.hoveredFolderId = target.folder.id;
      clearFolderTimer();
    } else if (target) {
      // a folder over a folder: the middle, held still, puts it inside;
      // the sides change places
      const {rect} = target;
      const inMiddle =
        Math.abs(point.x - (rect.x + rect.width / 2)) < rect.width / 4;
      // both wait a little, so that the finger can cross a side to the middle
      const id = target.folder.id;
      const key = `${inMiddle ? 'enter' : 'place'}-${id}`;
      if (current.hoveredFolderId !== id && folderTimer.current?.key !== key) {
        clearFolderTimer();
        current.hoveredFolderId = null;
        folderTimer.current = {
          key,
          timer: setTimeout(
            () => {
              const latest = drag.current;
              if (!latest) {
                return;
              }
              folderTimer.current = null;
              if (inMiddle) {
                latest.hoveredFolderId = id;
                Vibration.vibrate(10);
              } else {
                latest.gap = findGap(latest.finger);
              }
              publish();
            },
            inMiddle ? FOLDER_DWELL : PLACE_DWELL,
          ),
        };
      }
    } else {
      clearFolderTimer();
      current.hoveredFolderId = null;
      current.gap = findGap(point);
    }

    if (`${current.gap}|${current.hoveredFolderId}` !== before) {
      publish();
    }
  };

  // --- automatic scroll near the edges ---------------------------------

  const scrollStep = () => {
    scrollFrame.current = null;
    const current = drag.current;
    const grid = controller.current;
    if (!current?.isMoving || !current.layout || !grid) {
      return;
    }
    const {viewport} = current.layout;
    const {y} = current.finger;
    const fromTop = y - viewport.y;
    const fromBottom = viewport.y + viewport.height - y;
    // faster closer to the edge, full speed past it (header, tab bar)
    const speed =
      fromTop < EDGE
        ? -MAX_SCROLL_SPEED * (1 - Math.max(0, fromTop) / EDGE)
        : fromBottom < EDGE
          ? MAX_SCROLL_SPEED * (1 - Math.max(0, fromBottom) / EDGE)
          : 0;
    if (speed !== 0) {
      grid.scrollTo(Math.max(0, grid.getScrollY() + speed));
      update();
      scrollFrame.current = requestAnimationFrame(scrollStep);
    }
  };

  const startScrolling = () => {
    if (scrollFrame.current === null) {
      scrollFrame.current = requestAnimationFrame(scrollStep);
    }
  };

  // --- lift, move, drop --------------------------------------------------

  const measureGrid = async () => {
    const current = drag.current;
    const grid = controller.current;
    if (!current || !grid) {
      return;
    }
    measureBack(); // the arrow is gone at the root
    const layout = await grid.measure();
    if (drag.current === current && controller.current === grid) {
      current.layout = layout;
      update();
      publish();
    }
  };

  const reset = () => {
    clearFolderTimer();
    clearBackTimer();
    if (scrollFrame.current !== null) {
      cancelAnimationFrame(scrollFrame.current);
      scrollFrame.current = null;
    }
    drag.current = null;
    controller.current?.setPreview(null);
  };

  const hideGhost = () => {
    wasOverFolder.current = false;
    setGhost(null);
    scale.setValue(1);
    opacity.setValue(1);
  };

  // put the thumbnail down at `rect`, or let it shrink away into a folder
  const settleGhost = (rect: Rect | null, onEnd: () => void) => {
    const animations = rect
      ? [
          Animated.timing(position, {
            toValue: {
              x: rect.x - origin.current.x,
              y: rect.y - origin.current.y,
            },
            duration: 180,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.timing(scale, {
            toValue: 1,
            duration: 180,
            useNativeDriver: false,
          }),
        ]
      : [
          Animated.timing(scale, {
            toValue: 0.4,
            duration: 180,
            useNativeDriver: false,
          }),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 180,
            useNativeDriver: false,
          }),
        ];
    Animated.parallel(animations).start(() => {
      onEnd();
      hideGhost();
    });
  };

  const showError = (error: unknown) => {
    console.warn('Erreur lors du déplacement:', error);
    Alert.alert(
      'Déplacement impossible',
      error instanceof Error ? error.message : undefined,
    );
    EventRegister.emit('refreshHome');
  };

  const drop = () => {
    const current = drag.current;
    const grid = controller.current;
    const slots = current ? slotsOf(current.section) : [];
    reset();
    if (!current) {
      return;
    }

    // into a folder
    if (current.hoveredFolderId !== null) {
      const folderId = current.hoveredFolderId;
      if (grid) {
        grid.setItems(
          grid.getItems().filter(item => !sameItem(item, current.item)),
        );
      }
      settleGhost(null, () => {
        moveItem(current.item, folderId)
          .then(() => EventRegister.emit('refreshHome'))
          .catch(showError);
      });
      return;
    }

    // at the place of the hole, in the folder on screen
    if (grid && current.gap !== null) {
      const items = grid.getItems();
      const others = items.filter(item => !sameItem(item, current.item));
      const section = others.filter(
        item => sectionOf(item) === current.section,
      );
      const gap = Math.min(current.gap, section.length);
      const ordered = [...section];
      ordered.splice(gap, 0, current.item);
      const folders =
        current.section === 'folders'
          ? ordered
          : others.filter(item => !isFile(item));
      const files =
        current.section === 'files' ? ordered : others.filter(isFile);
      const oldIndex = items
        .filter(item => sectionOf(item) === current.section)
        .findIndex(item => sameItem(item, current.item));
      const isForeign = oldIndex === -1;
      grid.setItems([...folders, ...files]);

      settleGhost(slots[gap] ?? null, () => {
        if (!isForeign && oldIndex === gap) {
          return; // back at its place
        }
        const save = isForeign
          ? moveItem(current.item, grid.folderId).then(() => saveOrder(ordered))
          : saveOrder(ordered);
        save.then(() => EventRegister.emit('refreshHome')).catch(showError);
      });
      return;
    }

    // nowhere: nothing changes
    settleGhost(null, () => {});
  };

  const api = useMemo<DragApi>(
    () => ({
      register: grid => {
        controller.current = grid;
        if (drag.current) {
          // the drag goes on in this folder, once it has slid into place
          setTimeout(measureGrid, 400);
        }
      },
      unregister: grid => {
        if (controller.current === grid) {
          grid.setPreview(null);
          controller.current = null;
        }
      },
      lift: (grid, item, type, point, openMenu) => {
        controller.current = grid;
        const section = sectionOf(item);
        drag.current = {
          item,
          type,
          section,
          openMenu,
          start: point,
          finger: point,
          grab: {x: 0, y: 0},
          isMoving: false,
          layout: null,
          gap: grid
            .getItems()
            .filter(other => sectionOf(other) === section)
            .findIndex(other => sameItem(other, item)),
          hoveredFolderId: null,
          size: null,
        };
        Vibration.vibrate(15);
        publish(); // stops the scroll at once
        measureBack();

        containerRef.current?.measureInWindow((x, y) => {
          origin.current = {x, y};
        });
        grid.measure().then(layout => {
          const current = drag.current;
          if (current?.item !== item) {
            return;
          }
          current.layout = layout;
          const rect = layout[section][current.gap ?? 0];
          if (rect) {
            current.grab = {x: point.x - rect.x, y: point.y - rect.y};
            current.size = {width: rect.width, height: rect.height};
            position.setValue({
              x: rect.x - origin.current.x,
              y: rect.y - origin.current.y,
            });
            setGhost({item, rect, grab: current.grab});
            Animated.spring(scale, {
              toValue: LIFT_SCALE,
              friction: 6,
              useNativeDriver: false,
            }).start();
          }
          publish();
        });
      },
      release: () => {
        const current = drag.current;
        if (current && !current.isMoving) {
          reset();
          hideGhost();
          current.openMenu();
        }
      },
      registerBack: (view, goBackTo) => {
        back.current = view ? {view, goBack: goBackTo, rect: null} : null;
      },
    }),
    // the functions only read refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleMove = (event: GestureResponderEvent) => {
    const current = drag.current;
    if (!current) {
      return;
    }
    current.finger = {x: event.nativeEvent.pageX, y: event.nativeEvent.pageY};
    position.setValue({
      x: current.finger.x - current.grab.x - origin.current.x,
      y: current.finger.y - current.grab.y - origin.current.y,
    });
    update();
    startScrolling();
  };

  return (
    <DragContext.Provider value={api}>
      <BackHoverContext.Provider value={backHovered}>
        <View
          ref={containerRef}
          style={{flex: 1}}
          onLayout={() =>
            containerRef.current?.measureInWindow((x, y) => {
              origin.current = {x, y};
            })
          }
          // take the touch from the item once a lifted item moves
          onMoveShouldSetResponderCapture={event => {
            const current = drag.current;
            if (!current || !ghost) {
              return false;
            }
            const {pageX, pageY} = event.nativeEvent;
            if (
              Math.hypot(pageX - current.start.x, pageY - current.start.y) <
              DRAG_DISTANCE
            ) {
              return false;
            }
            current.isMoving = true;
            return true;
          }}
          onResponderMove={handleMove}
          onResponderRelease={drop}
          onResponderTerminate={() => {
            reset();
            hideGhost();
          }}
          onResponderTerminationRequest={() => false}>
          {children}
          {ghost && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.ghost,
                {
                  width: ghost.rect.width,
                  // grows and shrinks around the finger
                  transformOrigin: [ghost.grab.x, ghost.grab.y, 0],
                  opacity,
                  transform: [
                    {translateX: position.x},
                    {translateY: position.y},
                    {scale},
                  ],
                },
              ]}>
              <FileThumbnail
                data={ghost.item}
                onSelect={() => {}}
                onLongPress={() => {}}
                onPressOut={() => {}}
              />
            </Animated.View>
          )}
        </View>
      </BackHoverContext.Provider>
    </DragContext.Provider>
  );
};

const styles = StyleSheet.create({
  ghost: {
    position: 'absolute',
    left: 0,
    top: 0,
    boxShadow: '0px 12px 28px rgba(0, 0, 0, 0.55)',
  },
});
