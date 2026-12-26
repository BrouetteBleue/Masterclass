// Office files turned into a web page, on the phone: nothing is sent to the
// server. The page keeps the text, headings, lists, tables and pictures, not
// the exact layout.
import {DOMParser, Element, Node} from '@xmldom/xmldom';
import {strFromU8, unzipSync, Unzipped} from 'fflate';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';

// rows of a sheet shown: a bigger sheet would freeze the page
export const MAX_SHEET_ROWS = 2000;

// ---------- helpers ----------

export const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const CHUNK = 0x2000;
export const toBase64 = (bytes: Uint8Array) =>
  btoa(
    Array.from({length: Math.ceil(bytes.length / CHUNK)}, (_, index) =>
      String.fromCharCode(
        ...bytes.subarray(index * CHUNK, (index + 1) * CHUNK),
      ),
    ).join(''),
  );

const imageTypes: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  webp: 'image/webp',
};

// a picture of the archive as a data: address; null if a web page can't show it
const imageData = (zip: Unzipped, path: string) => {
  const bytes = zip[path];
  const type = imageTypes[path.split('.').pop()?.toLowerCase() ?? ''];
  return bytes && type ? `data:${type};base64,${toBase64(bytes)}` : null;
};

const readXml = (zip: Unzipped, path: string) => {
  const bytes = zip[path];
  return bytes
    ? new DOMParser().parseFromString(strFromU8(bytes), 'text/xml')
    : null;
};

const elements = (node: Node | null | undefined): Element[] =>
  node
    ? Array.from({length: node.childNodes.length}, (_, index) =>
        node.childNodes.item(index),
      ).filter((child): child is Element => child?.nodeType === 1)
    : [];

const nameOf = (element: Element) =>
  element.localName ?? element.nodeName.split(':').pop() ?? '';

const child = (node: Node | null | undefined, name: string) =>
  elements(node).find(element => nameOf(element) === name) ?? null;

// every element called `name` under `node`, at any depth
const descendants = (node: Node | null | undefined, name: string): Element[] =>
  elements(node).flatMap(element => [
    ...(nameOf(element) === name ? [element] : []),
    ...descendants(element, name),
  ]);

// lengths of the files ("2.5cm", "12pt", "0.5in") in points
const POINTS: Record<string, number> = {
  pt: 1,
  cm: 72 / 2.54,
  mm: 72 / 25.4,
  in: 72,
  pc: 12,
  px: 0.75,
};
export const toPoints = (length: string | null | undefined) => {
  const match = /^(-?[\d.]+)([a-z]*)$/.exec(length?.trim() ?? '');
  return match ? Number(match[1]) * (POINTS[match[2]] ?? 1) : 0;
};

// ---------- Word (.docx): mammoth ----------

export const docxToHtml = async (bytes: Uint8Array) => {
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  // the app reads `arrayBuffer` (browser build), Node (the tests) `buffer`
  const input = {arrayBuffer, buffer: bytes} as {arrayBuffer: ArrayBuffer};
  const {value} = await mammoth.convertToHtml(input, {
    styleMap: [
      "p[style-name='Title'] => h1.title:fresh",
      "p[style-name='Subtitle'] => h2:fresh",
    ],
  });
  return value;
};

// ---------- sheets (.xlsx, .xls, .ods): SheetJS ----------

export const sheetToHtml = (bytes: Uint8Array) => {
  const workbook = XLSX.read(bytes, {type: 'array'});
  const sheets = workbook.SheetNames.map(name => {
    const sheet = workbook.Sheets[name];
    if (!sheet?.['!ref']) {
      return `<h2>${escapeHtml(name)}</h2><p class="note">Feuille vide.</p>`;
    }
    const range = XLSX.utils.decode_range(sheet['!ref']);
    const rows = range.e.r - range.s.r + 1;
    const cut = rows > MAX_SHEET_ROWS;
    if (cut) {
      sheet['!ref'] = XLSX.utils.encode_range({
        s: range.s,
        e: {r: range.s.r + MAX_SHEET_ROWS - 1, c: range.e.c},
      });
    }
    const table = XLSX.utils.sheet_to_html(sheet, {header: '', footer: ''});
    const note = cut
      ? `<p class="note">${MAX_SHEET_ROWS} premières lignes sur ${rows}.</p>`
      : '';
    return `<h2>${escapeHtml(name)}</h2>${note}<div class="sheet">${table}</div>`;
  });
  return sheets.join('');
};

// ---------- OpenDocument styles ----------

type TextStyle = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  size?: number; // points
  color?: string;
  align?: string;
  parent?: string;
  numbered?: boolean[]; // list styles: numbered or bulleted, per level
};

const readStyles = (...roots: (Element | null)[]) => {
  const styles = new Map<string, TextStyle>();
  roots.forEach(root =>
    elements(root).forEach(element => {
      const name = element.getAttribute('style:name');
      if (!name) {
        return;
      }
      if (nameOf(element) === 'list-style') {
        styles.set(name, {
          numbered: elements(element).map(
            level => nameOf(level) === 'list-level-style-number',
          ),
        });
        return;
      }
      const text = child(element, 'text-properties');
      const paragraph = child(element, 'paragraph-properties');
      const weight = text?.getAttribute('fo:font-weight');
      const fontStyle = text?.getAttribute('fo:font-style');
      const underline = text?.getAttribute('style:text-underline-style');
      const strike = text?.getAttribute('style:text-line-through-style');
      const size = text?.getAttribute('fo:font-size');
      const align = paragraph?.getAttribute('fo:text-align');
      styles.set(name, {
        bold: weight ? weight === 'bold' || Number(weight) >= 600 : undefined,
        italic: fontStyle ? fontStyle !== 'normal' : undefined,
        underline: underline ? underline !== 'none' : undefined,
        strike: strike ? strike !== 'none' : undefined,
        size: size && !size.endsWith('%') ? toPoints(size) : undefined,
        color: text?.getAttribute('fo:color') || undefined,
        align: align || undefined,
        parent: element.getAttribute('style:parent-style-name') || undefined,
      });
    }),
  );
  return styles;
};

// a style with what it inherits from its parents
const resolveStyle = (
  styles: Map<string, TextStyle>,
  name: string | null,
  depth = 0,
): TextStyle => {
  const style = name ? styles.get(name) : undefined;
  if (!style || depth > 10) {
    return {};
  }
  const parent = resolveStyle(styles, style.parent ?? null, depth + 1);
  const own = Object.fromEntries(
    Object.entries(style).filter(([, value]) => value !== undefined),
  );
  return {...parent, ...own};
};

const alignments: Record<string, string> = {
  start: 'left',
  left: 'left',
  end: 'right',
  right: 'right',
  center: 'center',
  justify: 'justify',
};

// size: 'pt' in a document, or a share of the slide width in a presentation
const cssOf = (style: TextStyle, size?: (points: number) => string) =>
  [
    style.bold === true && 'font-weight:bold',
    style.bold === false && 'font-weight:normal',
    style.italic && 'font-style:italic',
    style.underline && style.strike && 'text-decoration:underline line-through',
    style.underline && !style.strike && 'text-decoration:underline',
    style.strike && !style.underline && 'text-decoration:line-through',
    style.color && `color:${style.color}`,
    style.align &&
      alignments[style.align] &&
      `text-align:${alignments[style.align]}`,
    style.size && size && `font-size:${size(style.size)}`,
  ]
    .filter(Boolean)
    .join(';');

// ---------- OpenDocument text (.odt) and the text of .odp ----------

type OdfContext = {
  zip: Unzipped;
  styles: Map<string, TextStyle>;
  size?: (points: number) => string;
  listStyle?: string; // style of the list around
  listLevel: number;
};

const styleAttribute = (css: string) => (css ? ` style="${css}"` : '');

const odfChildren = (node: Element, context: OdfContext): string =>
  Array.from({length: node.childNodes.length}, (_, index) =>
    odfNode(node.childNodes.item(index), context),
  ).join('');

const SKIPPED = new Set([
  'sequence-decls',
  'forms',
  'tracked-changes',
  'soft-page-break',
  'bookmark',
  'bookmark-start',
  'bookmark-end',
  'reference-mark-start',
  'reference-mark-end',
  'table-of-content-source',
  'alphabetical-index-source',
  'illustration-index-source',
  'note-body',
  'annotation',
  'annotation-end',
  'table-column',
  'table-columns',
  'covered-table-cell',
  'variable-decls',
  'user-field-decls',
  'notes', // speaker notes of a slide
]);

const odfNode = (node: Node | null, context: OdfContext): string => {
  if (!node) {
    return '';
  }
  if (node.nodeType === 3) {
    return escapeHtml(node.nodeValue ?? '');
  }
  if (node.nodeType !== 1) {
    return '';
  }
  const element = node as Element;
  const name = nameOf(element);
  if (SKIPPED.has(name)) {
    return '';
  }
  const style = () =>
    resolveStyle(context.styles, element.getAttribute('text:style-name'));
  const inner = () => odfChildren(element, context);

  switch (name) {
    case 'h': {
      const level = Math.min(
        Math.max(Number(element.getAttribute('text:outline-level')) || 1, 1),
        6,
      );
      return `<h${level}${styleAttribute(cssOf(style(), context.size))}>${inner()}</h${level}>`;
    }
    case 'p': {
      const content = inner();
      return `<p${styleAttribute(cssOf(style(), context.size))}>${content || '<br>'}</p>`;
    }
    case 'span': {
      const css = cssOf(style(), context.size);
      return css ? `<span style="${css}">${inner()}</span>` : inner();
    }
    case 'a':
      return `<a>${inner()}</a>`; // the page is read, not browsed
    case 's':
      return '&nbsp;'.repeat(Number(element.getAttribute('text:c')) || 1);
    case 'tab':
      return '&emsp;';
    case 'line-break':
      return '<br>';
    case 'note-citation':
      return `<sup>${inner()}</sup>`;
    case 'list': {
      const listStyle =
        element.getAttribute('text:style-name') ?? context.listStyle;
      const levels = listStyle
        ? context.styles.get(listStyle)?.numbered
        : undefined;
      const tag = levels?.[context.listLevel] ? 'ol' : 'ul';
      const items = odfChildren(element, {
        ...context,
        listStyle,
        listLevel: context.listLevel + 1,
      });
      return `<${tag}>${items}</${tag}>`;
    }
    case 'list-item':
    case 'list-header':
      return `<li>${inner()}</li>`;
    case 'table':
      return `<div class="sheet"><table>${inner()}</table></div>`;
    case 'table-row':
      return `<tr>${inner()}</tr>`;
    case 'table-cell': {
      const columns =
        Number(element.getAttribute('table:number-columns-spanned')) || 1;
      const rows =
        Number(element.getAttribute('table:number-rows-spanned')) || 1;
      const repeat = Math.min(
        Number(element.getAttribute('table:number-columns-repeated')) || 1,
        50, // a sheet repeats empty cells to the end of the row
      );
      const span =
        (columns > 1 ? ` colspan="${columns}"` : '') +
        (rows > 1 ? ` rowspan="${rows}"` : '');
      return `<td${span}>${inner()}</td>`.repeat(repeat);
    }
    case 'frame':
      return inner();
    case 'image': {
      const source = imageData(
        context.zip,
        element.getAttribute('xlink:href') ?? '',
      );
      return source ? `<img src="${source}">` : '';
    }
    default:
      // text-box, section, index-body, table-header-rows, g...: their content
      return inner();
  }
};

const odfStyles = (zip: Unzipped) => {
  const content = readXml(zip, 'content.xml');
  const styles = readXml(zip, 'styles.xml');
  const root = content?.documentElement ?? null;
  return {
    root,
    styles: readStyles(
      child(styles?.documentElement, 'styles'),
      child(styles?.documentElement, 'automatic-styles'),
      child(root, 'automatic-styles'),
    ),
    stylesRoot: styles?.documentElement ?? null,
  };
};

export const odtToHtml = (bytes: Uint8Array) => {
  const zip = unzipSync(bytes);
  const {root, styles} = odfStyles(zip);
  const text = child(child(root, 'body'), 'text');
  if (!text) {
    throw new Error('Ce document est illisible.');
  }
  return odfChildren(text, {
    zip,
    styles,
    size: points => `${points}pt`,
    listLevel: 0,
  });
};

// ---------- slides: positioned boxes in a frame of the slide's shape ----------

type Box = {x: number; y: number; width: number; height: number; html: string};
type Slide = {width: number; height: number; boxes: Box[]};

const percent = (value: number, total: number) =>
  `${((value / Math.max(total, 1)) * 100).toFixed(3)}%`;

// font sizes follow the width of the slide on the screen (container units)
const slideSize = (slideWidth: number) => (points: number) =>
  `${((points / Math.max(slideWidth, 1)) * 100).toFixed(3)}cqw`;

const slidesToHtml = (slides: Slide[]) =>
  slides
    .map((slide, index) => {
      const boxes = slide.boxes
        .map(
          box =>
            `<div class="box" style="left:${percent(box.x, slide.width)};top:${percent(box.y, slide.height)};width:${percent(box.width, slide.width)};height:${percent(box.height, slide.height)}">${box.html}</div>`,
        )
        .join('');
      return `<p class="note">Diapositive ${index + 1}</p><section class="slide" style="aspect-ratio:${slide.width}/${slide.height};font-size:${slideSize(slide.width)(18)}">${boxes}</section>`;
    })
    .join('');

// ---------- OpenDocument presentation (.odp) ----------

export const odpToHtml = (bytes: Uint8Array) => {
  const zip = unzipSync(bytes);
  const {root, styles, stylesRoot} = odfStyles(zip);
  const presentation = child(child(root, 'body'), 'presentation');
  if (!presentation) {
    throw new Error('Cette présentation est illisible.');
  }
  const layout = descendants(stylesRoot, 'page-layout-properties')[0];
  const width = toPoints(layout?.getAttribute('fo:page-width')) || 792;
  const height = toPoints(layout?.getAttribute('fo:page-height')) || 446;
  const context = {zip, styles, size: slideSize(width), listLevel: 0};

  // frames and shapes of a page, groups opened (their children are placed
  // on the page already)
  const shapes = (node: Element): Element[] =>
    elements(node).flatMap(element =>
      nameOf(element) === 'g' ? shapes(element) : [element],
    );

  const slides = elements(presentation)
    .filter(page => nameOf(page) === 'page')
    .map(page => ({
      width,
      height,
      boxes: shapes(page)
        .filter(shape => shape.getAttribute('svg:width'))
        .map(shape => {
          const kind = shape.getAttribute('presentation:class');
          const html = odfChildren(shape, context);
          return {
            x: toPoints(shape.getAttribute('svg:x')),
            y: toPoints(shape.getAttribute('svg:y')),
            width: toPoints(shape.getAttribute('svg:width')),
            height: toPoints(shape.getAttribute('svg:height')),
            html:
              kind === 'title'
                ? `<div style="font-size:${slideSize(width)(32)};font-weight:bold">${html}</div>`
                : html,
          };
        })
        .filter(box => box.html),
    }));
  return slidesToHtml(slides);
};

// ---------- PowerPoint (.pptx) ----------

const EMU_PER_POINT = 12700;

const relations = (zip: Unzipped, path: string) => {
  const folder = path.slice(0, path.lastIndexOf('/') + 1);
  const file = path.slice(folder.length);
  const rels = readXml(zip, `${folder}_rels/${file}.rels`);
  const targets = new Map<string, string>();
  elements(rels?.documentElement).forEach(relation => {
    const target = relation.getAttribute('Target') ?? '';
    // "../media/image1.png" from "ppt/slides/" -> "ppt/media/image1.png"
    const parts = (
      target.startsWith('/') ? target.slice(1) : folder + target
    ).split('/');
    const resolved = parts.reduce<string[]>(
      (stack, part) =>
        part === '..'
          ? stack.slice(0, -1)
          : part === '.'
            ? stack
            : [...stack, part],
      [],
    );
    targets.set(relation.getAttribute('Id') ?? '', resolved.join('/'));
  });
  return targets;
};

type Placement = {x: number; y: number; width: number; height: number};

const placementOf = (xfrm: Element | null): Placement | null => {
  const off = child(xfrm, 'off');
  const ext = child(xfrm, 'ext');
  if (!off || !ext) {
    return null;
  }
  return {
    x: Number(off.getAttribute('x')) / EMU_PER_POINT,
    y: Number(off.getAttribute('y')) / EMU_PER_POINT,
    width: Number(ext.getAttribute('cx')) / EMU_PER_POINT,
    height: Number(ext.getAttribute('cy')) / EMU_PER_POINT,
  };
};

// type and index of a placeholder: its place is given by the layout or master
const placeholderOf = (shape: Element) => {
  const ph = descendants(
    child(shape, 'nvSpPr') ?? child(shape, 'nvPicPr'),
    'ph',
  )[0];
  return ph
    ? {type: ph.getAttribute('type') || 'body', index: ph.getAttribute('idx')}
    : null;
};

const defaultSizes: Record<string, number> = {
  title: 40,
  ctrTitle: 44,
  subTitle: 24,
  body: 20,
};

const pptxText = (
  body: Element | null,
  fallbackSize: number,
  size: (points: number) => string,
) =>
  elements(body)
    .filter(paragraph => nameOf(paragraph) === 'p')
    .map(paragraph => {
      const align = child(paragraph, 'pPr')?.getAttribute('algn');
      const level = Number(child(paragraph, 'pPr')?.getAttribute('lvl')) || 0;
      const runs = elements(paragraph)
        .map(run => {
          const name = nameOf(run);
          if (name === 'br') {
            return '<br>';
          }
          if (name !== 'r' && name !== 'fld') {
            return '';
          }
          const props = child(run, 'rPr');
          const css = [
            `font-size:${size(Number(props?.getAttribute('sz')) / 100 || fallbackSize)}`,
            props?.getAttribute('b') === '1' && 'font-weight:bold',
            props?.getAttribute('i') === '1' && 'font-style:italic',
            props?.getAttribute('u') &&
              props.getAttribute('u') !== 'none' &&
              'text-decoration:underline',
          ]
            .filter(Boolean)
            .join(';');
          return `<span style="${css}">${escapeHtml(child(run, 't')?.textContent ?? '')}</span>`;
        })
        .join('');
      const css = [
        align === 'ctr' && 'text-align:center',
        align === 'r' && 'text-align:right',
        align === 'just' && 'text-align:justify',
        level > 0 && `margin-left:${level * 1.5}em`,
      ]
        .filter(Boolean)
        .join(';');
      return `<p${styleAttribute(css)}>${runs || '<br>'}</p>`;
    })
    .join('');

const pptxTable = (frame: Element, size: (points: number) => string) => {
  const table = descendants(frame, 'tbl')[0];
  if (!table) {
    return '';
  }
  const rows = elements(table)
    .filter(row => nameOf(row) === 'tr')
    .map(
      row =>
        `<tr>${elements(row)
          .filter(
            cell =>
              nameOf(cell) === 'tc' &&
              cell.getAttribute('hMerge') !== '1' &&
              cell.getAttribute('vMerge') !== '1',
          )
          .map(cell => {
            const span = Number(cell.getAttribute('gridSpan')) || 1;
            const rowSpan = Number(cell.getAttribute('rowSpan')) || 1;
            return `<td${span > 1 ? ` colspan="${span}"` : ''}${rowSpan > 1 ? ` rowspan="${rowSpan}"` : ''}>${pptxText(child(cell, 'txBody'), 14, size)}</td>`;
          })
          .join('')}</tr>`,
    )
    .join('');
  return `<table>${rows}</table>`;
};

export const pptxToHtml = (bytes: Uint8Array) => {
  const zip = unzipSync(bytes);
  const presentationPath = 'ppt/presentation.xml';
  const presentation = readXml(zip, presentationPath)?.documentElement;
  if (!presentation) {
    throw new Error('Cette présentation est illisible.');
  }
  const slideSizeElement = child(presentation, 'sldSz');
  const width =
    Number(slideSizeElement?.getAttribute('cx')) / EMU_PER_POINT || 720;
  const height =
    Number(slideSizeElement?.getAttribute('cy')) / EMU_PER_POINT || 405;
  const size = slideSize(width);
  const presentationRels = relations(zip, presentationPath);

  // places of the placeholders of a layout or master, by type and by index
  const placesOf = (path: string | undefined) => {
    const places = new Map<string, Placement>();
    const tree = path
      ? descendants(readXml(zip, path)?.documentElement, 'spTree')[0]
      : null;
    elements(tree).forEach(shape => {
      const placeholder = placeholderOf(shape);
      const placement = placementOf(child(child(shape, 'spPr'), 'xfrm'));
      if (placeholder && placement) {
        if (placeholder.index) {
          places.set(`idx:${placeholder.index}`, placement);
        }
        places.set(`type:${placeholder.type}`, placement);
      }
    });
    return places;
  };

  const slidePaths = elements(child(presentation, 'sldIdLst'))
    .map(slide => presentationRels.get(slide.getAttribute('r:id') ?? ''))
    .filter((path): path is string => Boolean(path && zip[path]));

  const slides = slidePaths.map(path => {
    const rels = relations(zip, path);
    const layoutPath = [...rels.values()].find(target =>
      target.includes('slideLayouts/'),
    );
    const masterPath = layoutPath
      ? [...relations(zip, layoutPath).values()].find(target =>
          target.includes('slideMasters/'),
        )
      : undefined;
    const layout = placesOf(layoutPath);
    const master = placesOf(masterPath);
    const inherited = (placeholder: {type: string; index: string | null}) => {
      const keys = [
        placeholder.index ? `idx:${placeholder.index}` : '',
        `type:${placeholder.type}`,
        placeholder.type === 'ctrTitle' ? 'type:title' : '',
        placeholder.type === 'subTitle' ? 'type:body' : '',
      ].filter(Boolean);
      return (
        keys.map(key => layout.get(key) ?? master.get(key)).find(Boolean) ??
        null
      );
    };

    // shapes of the slide, groups opened with their own coordinates mapped
    const boxes = (
      tree: Element | null,
      map: (p: Placement) => Placement,
    ): Box[] =>
      elements(tree).flatMap((shape): Box[] => {
        const name = nameOf(shape);
        if (name === 'grpSp') {
          const xfrm = child(child(shape, 'grpSpPr'), 'xfrm');
          const outer = placementOf(xfrm);
          const chOff = child(xfrm, 'chOff');
          const chExt = child(xfrm, 'chExt');
          if (!outer || !chOff || !chExt) {
            return boxes(shape, map);
          }
          const cx = Number(chOff.getAttribute('x')) / EMU_PER_POINT;
          const cy = Number(chOff.getAttribute('y')) / EMU_PER_POINT;
          const sx =
            outer.width /
            (Number(chExt.getAttribute('cx')) / EMU_PER_POINT || 1);
          const sy =
            outer.height /
            (Number(chExt.getAttribute('cy')) / EMU_PER_POINT || 1);
          return boxes(shape, p =>
            map({
              x: outer.x + (p.x - cx) * sx,
              y: outer.y + (p.y - cy) * sy,
              width: p.width * sx,
              height: p.height * sy,
            }),
          );
        }
        const placeholder = placeholderOf(shape);
        const own =
          placementOf(child(child(shape, 'spPr'), 'xfrm')) ??
          placementOf(child(shape, 'xfrm')); // graphic frames
        const placement = own
          ? map(own)
          : placeholder
            ? inherited(placeholder)
            : null;
        if (!placement) {
          return [];
        }
        const html = (() => {
          if (name === 'sp') {
            const fallback = defaultSizes[placeholder?.type ?? ''] ?? 18;
            const text = pptxText(child(shape, 'txBody'), fallback, size);
            const isTitle =
              placeholder?.type === 'title' || placeholder?.type === 'ctrTitle';
            return text && isTitle
              ? `<div style="font-weight:bold">${text}</div>`
              : text;
          }
          if (name === 'pic') {
            const embed = descendants(shape, 'blip')[0]?.getAttribute(
              'r:embed',
            );
            const source = embed ? imageData(zip, rels.get(embed) ?? '') : null;
            return source ? `<img src="${source}">` : '';
          }
          if (name === 'graphicFrame') {
            return pptxTable(shape, size);
          }
          return '';
        })();
        return html ? [{...placement, html}] : [];
      });

    const tree =
      descendants(readXml(zip, path)?.documentElement, 'spTree')[0] ?? null;
    return {width, height, boxes: boxes(tree, p => p)};
  });
  return slidesToHtml(slides);
};

// ---------- RTF ----------

const RTF_SKIPPED = new Set([
  'fonttbl',
  'colortbl',
  'stylesheet',
  'info',
  'pict',
  'header',
  'footer',
  'headerl',
  'headerr',
  'footerl',
  'footerr',
  'listtable',
  'listoverridetable',
  'rsidtbl',
  'generator',
  'xmlnstbl',
  'themedata',
  'colorschememapping',
  'datastore',
  'latentstyles',
  'fldinst',
]);

// a short RTF reader: paragraphs, bold, italic, underline and accents;
// tables become lines of text
export const rtfToHtml = (rtf: string) => {
  const state = {
    index: 0,
    out: [] as string[],
    paragraph: [] as string[],
    format: {bold: false, italic: false, underline: false, skip: false},
    stack: [] as {
      bold: boolean;
      italic: boolean;
      underline: boolean;
      skip: boolean;
    }[],
    unicodeSkip: 1,
    pendingSkip: 0,
  };
  const emit = (text: string) => {
    if (state.format.skip || !text) {
      return;
    }
    if (state.pendingSkip > 0) {
      const dropped = Math.min(state.pendingSkip, text.length);
      state.pendingSkip -= dropped;
      emit(text.slice(dropped));
      return;
    }
    const {bold, italic, underline} = state.format;
    const css = [
      bold && 'font-weight:bold',
      italic && 'font-style:italic',
      underline && 'text-decoration:underline',
    ]
      .filter(Boolean)
      .join(';');
    const escaped = escapeHtml(text);
    state.paragraph.push(
      css ? `<span style="${css}">${escaped}</span>` : escaped,
    );
  };
  const endParagraph = () => {
    state.out.push(`<p>${state.paragraph.join('') || '<br>'}</p>`);
    state.paragraph = [];
  };
  const cp1252 = new Map([
    [0x80, '€'],
    [0x82, '‚'],
    [0x84, '„'],
    [0x85, '…'],
    [0x8b, '‹'],
    [0x91, '‘'],
    [0x92, '’'],
    [0x93, '“'],
    [0x94, '”'],
    [0x95, '•'],
    [0x96, '–'],
    [0x97, '—'],
    [0x99, '™'],
    [0x9b, '›'],
    [0x9c, 'œ'],
    [0x8c, 'Œ'],
  ]);

  while (state.index < rtf.length) {
    const char = rtf[state.index];
    if (char === '{') {
      state.stack.push({...state.format});
      state.index += 1;
      // {\*\destination ...}: an extension unknown to us, skipped
      if (rtf.startsWith('\\*', state.index)) {
        state.format.skip = true;
      }
    } else if (char === '}') {
      state.format = state.stack.pop() ?? state.format;
      state.index += 1;
    } else if (char === '\\') {
      const next = rtf[state.index + 1];
      if (next === '\\' || next === '{' || next === '}') {
        emit(next);
        state.index += 2;
      } else if (next === "'") {
        const code = parseInt(rtf.substr(state.index + 2, 2), 16);
        emit(cp1252.get(code) ?? String.fromCharCode(code));
        state.index += 4;
      } else if (next === '~') {
        emit('\u00a0');
        state.index += 2;
      } else if (next === '\n' || next === '\r') {
        endParagraph();
        state.index += 2;
      } else {
        const match = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(
          rtf.slice(state.index, state.index + 40),
        );
        if (!match) {
          state.index += 2;
          continue;
        }
        state.index += match[0].length;
        const word = match[1];
        const value = match[2] === undefined ? null : Number(match[2]);
        const on = value !== 0;
        if (RTF_SKIPPED.has(word)) {
          state.format.skip = true;
        } else if (word === 'par' || word === 'sect' || word === 'row') {
          endParagraph();
        } else if (word === 'line') {
          state.paragraph.push('<br>');
        } else if (word === 'tab' || word === 'cell') {
          emit('\t');
        } else if (word === 'b') {
          state.format.bold = on;
        } else if (word === 'i') {
          state.format.italic = on;
        } else if (word === 'ul') {
          state.format.underline = on;
        } else if (word === 'ulnone') {
          state.format.underline = false;
        } else if (word === 'plain') {
          state.format = {
            ...state.format,
            bold: false,
            italic: false,
            underline: false,
          };
        } else if (word === 'uc') {
          state.unicodeSkip = value ?? 1;
        } else if (word === 'u' && value !== null) {
          emit(String.fromCharCode(value < 0 ? value + 65536 : value));
          state.pendingSkip = state.unicodeSkip; // the fallback characters after it
        } else if (word === 'emdash') {
          emit('—');
        } else if (word === 'endash') {
          emit('–');
        } else if (word === 'bullet') {
          emit('•');
        } else if (word === 'lquote') {
          emit('‘');
        } else if (word === 'rquote') {
          emit('’');
        } else if (word === 'ldblquote') {
          emit('“');
        } else if (word === 'rdblquote') {
          emit('”');
        }
      }
    } else if (char === '\n' || char === '\r') {
      state.index += 1; // line breaks of the file mean nothing
    } else {
      const end = rtf.slice(state.index).search(/[\\{}\r\n]/);
      const text =
        end === -1
          ? rtf.slice(state.index)
          : rtf.slice(state.index, state.index + end);
      emit(text);
      state.index += text.length;
    }
  }
  if (state.paragraph.length > 0) {
    endParagraph();
  }
  return state.out.join('');
};

// ---------- the page ----------

export const documentPage = (body: string) => `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=6">
<style>
  html { background: #0D0E12; }
  body { margin: 0; padding: 16px; font: 16px/1.5 -apple-system, Roboto, sans-serif;
         color: #1d1d1f; background: #fff; min-height: 100vh; box-sizing: border-box;
         overflow-wrap: break-word; }
  img { max-width: 100%; height: auto; }
  table { border-collapse: collapse; margin: 8px 0; }
  td, th { border: 1px solid #c8c8cc; padding: 4px 8px; vertical-align: top; }
  td p, th p { margin: 0; }
  .sheet { overflow-x: auto; }
  .sheet td { white-space: nowrap; }
  h2 { margin-top: 24px; }
  .note { color: #6e6e73; font-size: 13px; margin: 16px 0 6px; }
  .slide { position: relative; container-type: inline-size; background: #fff;
           border: 1px solid #c8c8cc; border-radius: 6px; overflow: hidden;
           line-height: 1.2; }
  .slide .box { position: absolute; overflow: hidden; }
  .slide .box p { margin: 0; }
  .slide .box img { width: 100%; height: 100%; object-fit: contain; }
  .slide table { width: 100%; }
  ul, ol { padding-left: 1.6em; }
</style></head><body>${body}</body></html>`;

// the web page of an office file of the library
export const convertToHtml = async (extension: string, bytes: Uint8Array) => {
  switch (extension.toLowerCase()) {
    case 'docx':
      return docxToHtml(bytes);
    case 'odt':
      return odtToHtml(bytes);
    case 'rtf':
      return rtfToHtml(strFromU8(bytes, true));
    case 'xlsx':
    case 'xls':
    case 'ods':
      return sheetToHtml(bytes);
    case 'odp':
      return odpToHtml(bytes);
    case 'pptx':
      return pptxToHtml(bytes);
    default:
      throw new Error('Aperçu impossible pour ce format.');
  }
};
