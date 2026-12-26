import {requireOptionalNativeModule} from 'expo';

// Pages of PDF files drawn by the phone (PdfRenderer on Android, PDFKit on iOS)
type DocumentsModule = {
  // size of every page, in points
  pdfInfo(uri: string): Promise<{pages: number; sizes: [number, number][]}>;
  // one page as a JPEG in base64, `width` pixels wide
  renderPdfPage(uri: string, index: number, width: number): Promise<string>;
  // top of the first page (16:9) saved as a JPEG at `target`
  pdfThumbnail(uri: string, target: string, width: number): Promise<boolean>;
  // forget the PDF kept open (closed, or changed by another app)
  closePdf(): Promise<void>;
};

export default requireOptionalNativeModule<DocumentsModule>('Documents');
