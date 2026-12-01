export type FontFamilyId = 'helvetica' | 'times' | 'courier';

export type TextAlign = 'left' | 'center' | 'right';

export type EditorTool =
  | 'select'
  | 'cutout'
  | 'whiteout'
  | 'text'
  | 'image'
  | 'formField'
  | 'eyedropper';

export type FormFieldType = 'text' | 'multiline' | 'date' | 'checkbox';

export interface BaseElement {
  id: string;
  pageIndex: number; // 0-based
  name: string;
  x: number; // PDF points from left
  y: number; // PDF points from top
  width: number; // PDF points
  height: number; // PDF points
  visible: boolean;
  locked: boolean;
}

export interface WhiteoutElement extends BaseElement {
  type: 'whiteout';
  fillColor: string;
  borderColor?: string;
  borderWidth?: number;
  opacity: number; // 0..1
}

export interface TextStyleProps {
  fontFamily: FontFamilyId;
  fontSize: number; // in PDF points
  bold: boolean;
  italic: boolean;
  color: string;
  align: TextAlign;
}

export interface TextElement extends BaseElement, TextStyleProps {
  type: 'text';
  text: string;
  backgroundColor?: string; // optional opaque background
}

export interface ImageElement extends BaseElement {
  type: 'image';
  dataUrl: string;
  aspectRatio: number;
  lockAspectRatio: boolean;
  opacity: number;
}

export interface FormFieldElement extends BaseElement, TextStyleProps {
  type: 'formField';
  fieldKey: string;
  questionLabel: string;
  description?: string;
  placeholder: string;
  defaultValue: string;
  fieldType: FormFieldType;
  required: boolean;
  showBoxBorder: boolean;
}

export type PageElement =
  | WhiteoutElement
  | TextElement
  | ImageElement
  | FormFieldElement;

export interface TextSpanInfo {
  text: string;
  x: number; // PDF pt from left
  y: number; // PDF pt from top
  width: number;
  height: number;
  fontFamily: FontFamilyId;
  fontSize: number; // rounded to 0.5pt
  bold: boolean;
  italic: boolean;
  rawFontName: string;
  color: string;
}

export interface DetectedFontStyle {
  id: string;
  fontFamily: FontFamilyId;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  color: string;
  rawFontName: string;
  sampleText: string;
  count: number;
}

export interface RenderedPageData {
  pageIndex: number;
  widthPt: number;
  heightPt: number;
  renderScale: number;
  imageDataUrl: string;
  textSpans: TextSpanInfo[];
}

export interface DocumentTemplate {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  pdfBase64: string;
  elements: PageElement[];
  pageCount: number;
  fieldCount: number;
}

export type ActiveTextStyle = TextStyleProps;
