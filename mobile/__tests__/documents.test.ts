import {strToU8, zipSync} from 'fflate';
import * as XLSX from 'xlsx';
import {
  MAX_SHEET_ROWS,
  odtToHtml,
  pptxToHtml,
  rtfToHtml,
  sheetToHtml,
  toPoints,
} from '@/functions/DocumentConvert';
import {canPreview, getDocumentKind, isMediaFile} from '@/utils/documents';
import {decodeText, encodeText} from '@/utils/textFile';

test('document kinds', () => {
  expect(getDocumentKind('PDF')).toBe('pdf');
  expect(getDocumentKind('docx')).toBe('document');
  expect(getDocumentKind('ods')).toBe('sheet');
  expect(getDocumentKind('pptx')).toBe('slides');
  expect(getDocumentKind('md')).toBe('text');
  expect(getDocumentKind('mp4')).toBeNull();
  expect(isMediaFile('MP3')).toBe(true);
  expect(isMediaFile('pdf')).toBe(false);
  expect(canPreview('doc')).toBe(false); // opened in another app
  expect(canPreview('odt')).toBe(true);
});

test('a UTF-8 text with a BOM and Windows line endings is saved as it was', () => {
  const bytes = new Uint8Array([
    0xef,
    0xbb,
    0xbf,
    ...strToU8('Été\r\n€ 2\r\n'),
  ]);
  const {text, format} = decodeText(bytes);
  expect(text).toBe('Été\n€ 2\n');
  expect(format).toEqual({bom: true, crlf: true, latin1: false});
  expect(encodeText(text, format)).toEqual(bytes);
  expect(
    new TextDecoder('utf-8', {ignoreBOM: true}).decode(
      encodeText('a\nb', format),
    ),
  ).toBe('\ufeffa\r\nb');
});

test('a Latin-1 text stays Latin-1', () => {
  const bytes = new Uint8Array([0x45, 0x74, 0xe9, 0x0a]); // "Eté\n"
  const {text, format} = decodeText(bytes);
  expect(text).toBe('Eté\n');
  expect(format.latin1).toBe(true);
  expect(encodeText(text, format)).toEqual(bytes);
  expect(encodeText('€', format)).toEqual(new Uint8Array([0x3f])); // "?"
});

test('lengths in points', () => {
  expect(toPoints('72pt')).toBe(72);
  expect(toPoints('1in')).toBe(72);
  expect(toPoints('2.54cm')).toBeCloseTo(72);
  expect(toPoints(null)).toBe(0);
});

test('RTF: paragraphs, bold, accents and unicode', () => {
  const html = rtfToHtml(
    "{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}{\\*\\generator x;}Un {\\b gras}.\\par \\'e9t\\'e9 \\u8364? fin\\par}",
  );
  expect(html).toBe(
    '<p>Un <span style="font-weight:bold">gras</span>.</p><p>été € fin</p>',
  );
});

const NS =
  'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"';

test('OpenDocument text: headings, styles, lists and tables', () => {
  const content = `<?xml version="1.0"?><office:document-content ${NS}>
    <office:automatic-styles>
      <style:style style:name="T1" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style>
      <text:list-style style:name="L1"><text:list-level-style-number text:level="1"/></text:list-style>
    </office:automatic-styles>
    <office:body><office:text>
      <text:h text:outline-level="2">Titre &amp; co</text:h>
      <text:p>Un <text:span text:style-name="T1">mot</text:span><text:s text:c="2"/>fin</text:p>
      <text:list text:style-name="L1"><text:list-item><text:p>un</text:p></text:list-item></text:list>
      <table:table><table:table-row><table:table-cell table:number-columns-spanned="2"><text:p>A</text:p></table:table-cell></table:table-row></table:table>
    </office:text></office:body></office:document-content>`;
  const html = odtToHtml(zipSync({'content.xml': strToU8(content)}));
  expect(html).toContain('<h2>Titre &amp; co</h2>');
  expect(html).toContain(
    '<span style="font-weight:bold">mot</span>&nbsp;&nbsp;fin',
  );
  expect(html).toContain('<ol><li><p>un</p></li></ol>');
  expect(html).toContain('<td colspan="2"><p>A</p></td>');
});

test('PowerPoint: a text box placed on the slide', () => {
  const pml =
    'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const zip = zipSync({
    'ppt/presentation.xml': strToU8(
      `<p:presentation ${pml}><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="9144000" cy="5143500"/></p:presentation>`,
    ),
    'ppt/_rels/presentation.xml.rels': strToU8(
      '<Relationships><Relationship Id="rId2" Target="slides/slide1.xml"/></Relationships>',
    ),
    'ppt/slides/slide1.xml': strToU8(
      `<p:sld ${pml}><p:cSld><p:spTree>
        <p:sp><p:nvSpPr/><p:spPr><a:xfrm><a:off x="914400" y="514350"/><a:ext cx="4572000" cy="1028700"/></a:xfrm></p:spPr>
          <p:txBody><a:p><a:pPr algn="ctr"/><a:r><a:rPr sz="3600" b="1"/><a:t>Bonjour</a:t></a:r></a:p></p:txBody></p:sp>
      </p:spTree></p:cSld></p:sld>`,
    ),
  });
  const html = pptxToHtml(zip);
  expect(html).toContain('aspect-ratio:720/405');
  expect(html).toContain(
    'left:10.000%;top:10.000%;width:50.000%;height:20.000%',
  );
  expect(html).toContain(
    '<p style="text-align:center"><span style="font-size:5.000cqw;font-weight:bold">Bonjour</span></p>',
  );
});

test('sheets: every sheet, long ones cut', () => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    book,
    XLSX.utils.aoa_to_sheet([
      ['Nom', 'Âge'],
      ['Alice', 30],
    ]),
    'Gens',
  );
  const rows = Array.from({length: MAX_SHEET_ROWS + 10}, (_, index) => [index]);
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), 'Long');
  const bytes = new Uint8Array(
    XLSX.write(book, {type: 'array', bookType: 'xlsx'}),
  );
  const html = sheetToHtml(bytes);
  expect(html).toContain('<h2>Gens</h2>');
  expect(html).toContain('Alice');
  expect(html).toContain(
    `${MAX_SHEET_ROWS} premières lignes sur ${MAX_SHEET_ROWS + 10}.`,
  );
  expect(html).not.toContain(`>${MAX_SHEET_ROWS + 5}<`);
});
