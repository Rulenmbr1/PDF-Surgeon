import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EditorSettingsModal } from './components/EditorSettingsModal';
import { HelpModal } from './components/HelpModal';
import { LeftSidebar } from './components/LeftSidebar';
import { PdfCanvasWorkspace } from './components/PdfCanvasWorkspace';
import { PortableGuideModal } from './components/PortableGuideModal';
import { QuestionnaireModal } from './components/QuestionnaireModal';
import { RightInspector } from './components/RightInspector';
import {
  SaveTemplatePromptModal,
  type FieldDetailDraft,
} from './components/SaveTemplatePromptModal';
import { TemplateOfferModal } from './components/TemplateOfferModal';
import { TemplatesModal } from './components/TemplatesModal';
import { ToolRibbon } from './components/ToolRibbon';
import { TopBar } from './components/TopBar';
import { WebPdfSearchModal } from './components/WebPdfSearchModal';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  WhiteoutFollowUpModal,
  type WhiteoutFollowUpTarget,
} from './components/WhiteoutFollowUpModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import type {
  ActiveTextStyle,
  DetectedFontStyle,
  DocumentTemplate,
  EditorTool,
  FormFieldElement,
  ImageElement,
  PageElement,
  RenderedPageData,
  TextElement,
  TextSpanInfo,
  WhiteoutElement,
} from './types/editor';
import {
  addBlankPageToPdf,
  createBlankPdfBytes,
  createSampleDocumentBytes,
  deletePageFromPdf,
  duplicatePageInPdf,
  exportEditedPdf,
  formatFontFamilyName,
  loadPdfDocument,
  matchTextStyleUnderRect,
} from './utils/pdfEngine';
import {
  analyzeMarqueeSelection,
  copyCutoutToSystemClipboard,
  sampleBackgroundHexForRect,
  type CutoutAnalysisResult,
  type MarqueeRect,
} from './utils/cutoutEngine';
import {
  base64ToUint8Array,
  deleteTemplateLocally,
  isDesktopExecutable,
  listSavedTemplates,
  openAppRootDirectory,
  openTemplatesDirectory,
  savePdfToOutput,
  saveTemplateLocally,
  uint8ArrayToBase64,
} from './utils/storage';

interface EditorSnapshot {
  elements: PageElement[];
  formValues: Record<string, string>;
}

type InternalClipboardItem =
  | {
      kind: 'cutout';
      dataUrl: string;
      width: number;
      height: number;
      x: number;
      y: number;
    }
  | {
      kind: 'element';
      element: PageElement;
    };

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  // Document state
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState<string>('Untitled.pdf');
  const [pages, setPages] = useState<RenderedPageData[]>([]);
  const [detectedStyles, setDetectedStyles] = useState<DetectedFontStyle[]>([]);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Canvas & History state
  const [elements, setElements] = useState<PageElement[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<EditorSnapshot[]>([
    { elements: [], formValues: {} },
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const elementsRef = useRef<PageElement[]>(elements);
  elementsRef.current = elements;
  const formValuesRef = useRef<Record<string, string>>(formValues);
  formValuesRef.current = formValues;
  const historyIndexRef = useRef<number>(historyIndex);
  historyIndexRef.current = historyIndex;

  // Tool & Style state
  const [activeTool, setActiveTool] = useState<EditorTool>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1.05);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(false);
  const [showAlignmentGuides, setShowAlignmentGuides] = useState<boolean>(true);
  const [snapToGuides, setSnapToGuides] = useState<boolean>(false);
  const [activeStyle, setActiveStyle] = useState<ActiveTextStyle>({
    fontFamily: 'helvetica',
    fontSize: 12,
    bold: false,
    italic: false,
    color: '#0f172a',
    align: 'left',
  });

  // Marquee Cutout & Clipboard state
  const [marqueeRect, setMarqueeRect] = useState<MarqueeRect | null>(null);
  const [marqueeAnalysis, setMarqueeAnalysis] = useState<CutoutAnalysisResult | null>(null);
  const [bgTolerance, setBgTolerance] = useState<number>(36);
  const [clipboardItem, setClipboardItem] = useState<InternalClipboardItem | null>(null);

  // Modals & Templates
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [showTemplatesModal, setShowTemplatesModal] = useState<boolean>(false);
  const [showQuestionnaireModal, setShowQuestionnaireModal] = useState<boolean>(false);
  const [showPortableModal, setShowPortableModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [showWebSearchModal, setShowWebSearchModal] = useState<boolean>(false);
  const [showTemplateOfferModal, setShowTemplateOfferModal] = useState<boolean>(false);
  const [showSaveTemplatePromptModal, setShowSaveTemplatePromptModal] =
    useState<boolean>(false);
  const [templateCreationMode, setTemplateCreationMode] = useState<boolean>(false);
  const [hasUnsavedTemplateWork, setHasUnsavedTemplateWork] = useState<boolean>(false);
  const [pendingPostSaveAction, setPendingPostSaveAction] = useState<
    null | 'goHome' | 'exitTemplateMode' | 'exportPdf'
  >(null);
  const [pendingWhiteout, setPendingWhiteout] =
    useState<WhiteoutFollowUpTarget | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Hidden file inputs
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const replaceImageTargetIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  // Load saved templates from IndexedDB on mount
  const refreshTemplates = useCallback(async () => {
    const list = await listSavedTemplates();
    setTemplates(list);
  }, []);

  useEffect(() => {
    refreshTemplates();
  }, [refreshTemplates]);

  // History helper
  const commitState = useCallback(
    (nextElements: PageElement[], nextFormValues: Record<string, string>) => {
      const snap: EditorSnapshot = {
        elements: nextElements.map((el) => ({ ...el })),
        formValues: { ...nextFormValues },
      };
      elementsRef.current = snap.elements;
      formValuesRef.current = snap.formValues;
      setElements(snap.elements);
      setFormValues(snap.formValues);

      const curIdx = historyIndexRef.current;
      const nextIdx = Math.min(59, curIdx + 1);
      historyIndexRef.current = nextIdx;
      setHistory((prev) => {
        const sliced = prev.slice(0, curIdx + 1);
        return [...sliced, snap].slice(-60);
      });
      setHistoryIndex(nextIdx);
    },
    []
  );

  const commitCurrentSnapshot = useCallback(() => {
    commitState(elementsRef.current, formValuesRef.current);
  }, [commitState]);

  const handleUndo = useCallback(() => {
    const curIdx = historyIndexRef.current;
    if (curIdx <= 0) return;
    const nextIdx = curIdx - 1;
    const snap = history[nextIdx];
    const restoredEls = snap.elements.map((el) => ({ ...el }));
    const restoredVals = { ...snap.formValues };
    elementsRef.current = restoredEls;
    formValuesRef.current = restoredVals;
    historyIndexRef.current = nextIdx;
    setElements(restoredEls);
    setFormValues(restoredVals);
    setHistoryIndex(nextIdx);
    setSelectedId(null);
  }, [history]);

  const handleRedo = useCallback(() => {
    const curIdx = historyIndexRef.current;
    if (curIdx >= history.length - 1) return;
    const nextIdx = curIdx + 1;
    const snap = history[nextIdx];
    const restoredEls = snap.elements.map((el) => ({ ...el }));
    const restoredVals = { ...snap.formValues };
    elementsRef.current = restoredEls;
    formValuesRef.current = restoredVals;
    historyIndexRef.current = nextIdx;
    setElements(restoredEls);
    setFormValues(restoredVals);
    setHistoryIndex(nextIdx);
    setSelectedId(null);
  }, [history]);

  // Load a PDF byte array into editor
  const openPdfBuffer = useCallback(
    async (
      bytes: Uint8Array,
      name: string,
      initialElements: PageElement[] = [],
      initialFormValues: Record<string, string> = {},
      openQuestionnaireAfter = false
    ): Promise<boolean> => {
      setIsLoadingDoc(true);
      try {
        const { pages: loadedPages, detectedStyles: styles } =
          await loadPdfDocument(bytes);
        setPdfBytes(bytes);
        setFileName(name);
        setPages(loadedPages);
        setDetectedStyles(styles);
        setCurrentPageIndex(0);
        setSelectedId(null);
        setActiveTool('select');
        setTemplateCreationMode(false);
        setHasUnsavedTemplateWork(false);
        setPendingWhiteout(null);
        setShowSaveTemplatePromptModal(false);
        setPendingPostSaveAction(null);

        // Adopt primary body font detected from PDF automatically if available
        if (styles.length > 0) {
          const primary = styles[0];
          setActiveStyle((prev) => ({
            ...prev,
            fontFamily: primary.fontFamily,
            fontSize: primary.fontSize,
            bold: primary.bold,
            italic: primary.italic,
            color: primary.color,
          }));
        }

        const initSnap: EditorSnapshot = {
          elements: initialElements,
          formValues: initialFormValues,
        };
        elementsRef.current = initialElements;
        formValuesRef.current = initialFormValues;
        historyIndexRef.current = 0;
        setElements(initialElements);
        setFormValues(initialFormValues);
        setHistory([initSnap]);
        setHistoryIndex(0);

        if (
          openQuestionnaireAfter &&
          initialElements.some((el) => el.type === 'formField')
        ) {
          setShowQuestionnaireModal(true);
        }
        return true;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to parse PDF document.';
        showToast(`Error: ${msg}`);
        return false;
      } finally {
        setIsLoadingDoc(false);
      }
    },
    [showToast]
  );

  const handleOpenPdfFile = async (file: File) => {
    const buffer = await file.arrayBuffer();
    const ok = await openPdfBuffer(new Uint8Array(buffer), file.name);
    if (ok) {
      showToast(`Opened ${file.name}`);
      setShowTemplateOfferModal(true);
    }
  };

  const handleCreateBlankPdf = async (preset: 'letter' | 'a4' = 'letter') => {
    const w = preset === 'a4' ? 595.28 : 612;
    const h = preset === 'a4' ? 841.89 : 792;
    const bytes = await createBlankPdfBytes(w, h);
    await openPdfBuffer(
      bytes,
      preset === 'a4' ? 'Blank_A4.pdf' : 'Blank_Letter.pdf'
    );
    showToast(`Created blank ${preset.toUpperCase()} PDF`);
  };

  const handleLoadSampleDocument = async () => {
    const { bytes, suggestedElements } = await createSampleDocumentBytes();
    const initialVals: Record<string, string> = {};
    for (const el of suggestedElements) {
      if (el.type === 'formField' && el.defaultValue) {
        initialVals[el.fieldKey] = el.defaultValue;
      }
    }
    await openPdfBuffer(
      bytes,
      'Northstar_Work_Order.pdf',
      suggestedElements,
      initialVals,
      false
    );
    showToast('Sample Work Order loaded — try Whiteout, Match Font, or Fill Questionnaire');
  };

  // Page manipulations
  const reloadPagesKeepingElements = async (
    nextBytes: Uint8Array,
    nextElements: PageElement[],
    nextPageIdx: number
  ) => {
    setIsLoadingDoc(true);
    try {
      const { pages: loadedPages, detectedStyles: styles } =
        await loadPdfDocument(nextBytes);
      setPdfBytes(nextBytes);
      setPages(loadedPages);
      setDetectedStyles(styles);
      setCurrentPageIndex(Math.max(0, Math.min(loadedPages.length - 1, nextPageIdx)));
      setSelectedId(null);
      commitState(nextElements, formValues);
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleAddBlankPage = async () => {
    if (!pdfBytes) return;
    const cur = pages[currentPageIndex];
    const nextBytes = await addBlankPageToPdf(
      pdfBytes,
      cur?.widthPt || 612,
      cur?.heightPt || 792
    );
    await reloadPagesKeepingElements(nextBytes, elements, pages.length);
    showToast('Added blank page');
  };

  const handleDuplicatePage = async (idx: number) => {
    if (!pdfBytes) return;
    const nextBytes = await duplicatePageInPdf(pdfBytes, idx);
    // Shift elements after idx by +1, and clone elements on idx onto idx+1
    const shifted = elements.map((el) =>
      el.pageIndex > idx ? { ...el, pageIndex: el.pageIndex + 1 } : el
    );
    const cloned = elements
      .filter((el) => el.pageIndex === idx)
      .map((el) => ({
        ...el,
        id: makeId(el.type),
        pageIndex: idx + 1,
      }));
    await reloadPagesKeepingElements(nextBytes, [...shifted, ...cloned], idx + 1);
    showToast(`Duplicated page ${idx + 1}`);
  };

  const handleDeletePage = async (idx: number) => {
    if (!pdfBytes || pages.length <= 1) return;
    const nextBytes = await deletePageFromPdf(pdfBytes, idx);
    const updatedElements = elements
      .filter((el) => el.pageIndex !== idx)
      .map((el) =>
        el.pageIndex > idx ? { ...el, pageIndex: el.pageIndex - 1 } : el
      );
    await reloadPagesKeepingElements(
      nextBytes,
      updatedElements,
      Math.max(0, idx - 1)
    );
    showToast(`Deleted page ${idx + 1}`);
  };

  // Element Creation
  const handleCreateElement = (
    tool: 'whiteout' | 'text' | 'formField',
    rect: { x: number; y: number; width: number; height: number }
  ) => {
    const countOfType = elements.filter((el) => el.type === tool).length + 1;
    let newEl: PageElement;

    if (tool === 'whiteout') {
      const el: WhiteoutElement = {
        id: makeId('whiteout'),
        type: 'whiteout',
        pageIndex: currentPageIndex,
        name: `Whiteout ${countOfType}`,
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        visible: true,
        locked: false,
        fillColor: '#ffffff',
        opacity: 1,
      };
      newEl = el;
    } else if (tool === 'text') {
      const el: TextElement = {
        id: makeId('text'),
        type: 'text',
        pageIndex: currentPageIndex,
        name: `Text ${countOfType}`,
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        visible: true,
        locked: false,
        text: 'New text',
        ...activeStyle,
      };
      newEl = el;
    } else {
      const el: FormFieldElement = {
        id: makeId('field'),
        type: 'formField',
        pageIndex: currentPageIndex,
        name: `Field ${countOfType}`,
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        visible: true,
        locked: false,
        fieldKey: `field_${countOfType}`,
        questionLabel: `Question ${countOfType}`,
        placeholder: 'Enter value',
        defaultValue: '',
        fieldType: rect.height > 48 ? 'multiline' : 'text',
        required: false,
        showBoxBorder: false,
        ...activeStyle,
      };
      newEl = el;
    }

    const buildMatchedFormField = (
      rectBox: { x: number; y: number; width: number; height: number },
      pageIdx: number,
      currentEls: PageElement[]
    ): FormFieldElement => {
      const existingKeys = new Set(
        currentEls
          .filter((el): el is FormFieldElement => el.type === 'formField')
          .map((el) => el.fieldKey)
      );
      let fieldNum =
        currentEls.filter((el) => el.type === 'formField').length + 1;
      while (existingKeys.has(`field_${fieldNum}`)) {
        fieldNum += 1;
      }

      const matched = matchTextStyleUnderRect(
        pages[pageIdx],
        rectBox,
        activeStyle
      );

      return {
        id: makeId('field'),
        type: 'formField',
        pageIndex: pageIdx,
        name: `Field ${fieldNum}`,
        x: rectBox.x,
        y: rectBox.y,
        width: rectBox.width,
        height: rectBox.height,
        visible: true,
        locked: false,
        fieldKey: `field_${fieldNum}`,
        questionLabel: `Field ${fieldNum}`,
        description: '',
        placeholder: '',
        defaultValue: '',
        fieldType: matched.fieldType,
        required: false,
        showBoxBorder: false,
        fontFamily: matched.fontFamily,
        fontSize: matched.fontSize,
        bold: matched.bold,
        italic: matched.italic,
        color: matched.color,
        align: matched.align,
      };
    };

    if (tool === 'whiteout') {
      const createdWhiteoutId = newEl.id;
      const targetPage = pages[currentPageIndex];
      sampleBackgroundHexForRect(targetPage, rect).then((bgHex) => {
        if (bgHex === '#ffffff') return;
        setElements((prev) => {
          const updated = prev.map((el) =>
            el.id === createdWhiteoutId && el.type === 'whiteout'
              ? { ...el, fillColor: bgHex }
              : el
          );
          elementsRef.current = updated;
          return updated;
        });
      });
    }

    if (tool === 'whiteout' && templateCreationMode) {
      const autoField = buildMatchedFormField(rect, currentPageIndex, elements);
      const next = [...elements, newEl, autoField];
      commitState(next, formValues);
      setSelectedId(autoField.id);
      setActiveTool('whiteout');
      setHasUnsavedTemplateWork(true);
      showToast(
        `Matched form field created (${formatFontFamilyName(autoField.fontFamily)} ${autoField.fontSize}pt)`
      );
      return;
    }

    const next = [...elements, newEl];
    commitState(next, formValues);
    setSelectedId(newEl.id);
    setActiveTool('select');

    if (tool === 'whiteout') {
      setPendingWhiteout({
        pageIndex: currentPageIndex,
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      });
    }
  };

  const handleConfirmWhiteoutFollowUp = (kind: 'text' | 'formField') => {
    if (!pendingWhiteout) return;
    const currentEls = elementsRef.current;
    const currentVals = formValuesRef.current;
    const countOfType = currentEls.filter((el) => el.type === kind).length + 1;
    const matched = matchTextStyleUnderRect(
      pages[pendingWhiteout.pageIndex],
      pendingWhiteout,
      activeStyle
    );

    let newEl: PageElement;
    if (kind === 'text') {
      const el: TextElement = {
        id: makeId('text'),
        type: 'text',
        pageIndex: pendingWhiteout.pageIndex,
        name: `Text ${countOfType}`,
        x: pendingWhiteout.x,
        y: pendingWhiteout.y,
        width: pendingWhiteout.width,
        height: pendingWhiteout.height,
        visible: true,
        locked: false,
        text: 'New text',
        fontFamily: matched.fontFamily,
        fontSize: matched.fontSize,
        bold: matched.bold,
        italic: matched.italic,
        color: matched.color,
        align: matched.align,
      };
      newEl = el;
    } else {
      const existingKeys = new Set(
        currentEls
          .filter((el): el is FormFieldElement => el.type === 'formField')
          .map((el) => el.fieldKey)
      );
      let fieldNum = countOfType;
      while (existingKeys.has(`field_${fieldNum}`)) {
        fieldNum += 1;
      }
      const el: FormFieldElement = {
        id: makeId('field'),
        type: 'formField',
        pageIndex: pendingWhiteout.pageIndex,
        name: `Field ${fieldNum}`,
        x: pendingWhiteout.x,
        y: pendingWhiteout.y,
        width: pendingWhiteout.width,
        height: pendingWhiteout.height,
        visible: true,
        locked: false,
        fieldKey: `field_${fieldNum}`,
        questionLabel: `Field ${fieldNum}`,
        description: '',
        placeholder: '',
        defaultValue: '',
        fieldType: matched.fieldType,
        required: false,
        showBoxBorder: false,
        fontFamily: matched.fontFamily,
        fontSize: matched.fontSize,
        bold: matched.bold,
        italic: matched.italic,
        color: matched.color,
        align: matched.align,
      };
      newEl = el;
    }

    commitState([...currentEls, newEl], currentVals);
    setSelectedId(newEl.id);
    setActiveTool('select');
    setPendingWhiteout(null);
    showToast(
      kind === 'text'
        ? 'Text box placed over whiteout — double-click to type or drag handles to resize'
        : 'Form field placed over whiteout — drag handles to resize freely'
    );
  };

  // Insert or replace image from device
  const handleImageFileSelected = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const natW = img.naturalWidth || 300;
        const natH = img.naturalHeight || 200;
        const ratio = natW / natH;

        const replaceId = replaceImageTargetIdRef.current;
        if (replaceId) {
          replaceImageTargetIdRef.current = null;
          const next = elements.map((el) =>
            el.id === replaceId && el.type === 'image'
              ? {
                  ...el,
                  dataUrl,
                  aspectRatio: ratio,
                  height: el.lockAspectRatio ? el.width / ratio : el.height,
                }
              : el
          );
          commitState(next, formValues);
          showToast('Image replaced');
          return;
        }

        const page = pages[currentPageIndex];
        const maxW = Math.min(240, (page?.widthPt || 612) * 0.5);
        const w = Math.min(maxW, natW);
        const h = w / ratio;
        const x = ((page?.widthPt || 612) - w) / 2;
        const y = ((page?.heightPt || 792) - h) / 3;

        const imgEl: ImageElement = {
          id: makeId('img'),
          type: 'image',
          pageIndex: currentPageIndex,
          name: file.name.replace(/\.[^.]+$/, '') || 'Image',
          x,
          y,
          width: w,
          height: h,
          visible: true,
          locked: false,
          dataUrl,
          aspectRatio: ratio,
          lockAspectRatio: true,
          opacity: 1,
        };

        commitState([...elements, imgEl], formValues);
        setSelectedId(imgEl.id);
        setActiveTool('select');
        showToast('Image inserted');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Preview update (no history push until commit)
  const handlePreviewUpdateElement = useCallback(
    (id: string, patch: Partial<PageElement>) => {
      setElements((prev) => {
        const next = prev.map((el) =>
          el.id === id ? ({ ...el, ...patch } as PageElement) : el
        );
        elementsRef.current = next;
        return next;
      });
    },
    []
  );

  // Explicit property update
  const handleUpdateElement = (
    id: string,
    patch: Partial<PageElement>,
    commit = true
  ) => {
    const next = elementsRef.current.map((el) =>
      el.id === id ? ({ ...el, ...patch } as PageElement) : el
    );
    elementsRef.current = next;
    if (commit) {
      commitState(next, formValuesRef.current);
    } else {
      setElements(next);
    }

    if (selectedId === id) {
      const updatedEl = next.find((el) => el.id === id);
      if (
        updatedEl &&
        (updatedEl.type === 'text' || updatedEl.type === 'formField')
      ) {
        setActiveStyle({
          fontFamily: updatedEl.fontFamily,
          fontSize: updatedEl.fontSize,
          bold: updatedEl.bold,
          italic: updatedEl.italic,
          color: updatedEl.color,
          align: updatedEl.align,
        });
      }
    }
  };

  const handleSelectElementWithPage = useCallback((id: string | null) => {
    if (id) {
      const target = elementsRef.current.find((el) => el.id === id);
      if (target && target.pageIndex !== currentPageIndex) {
        setCurrentPageIndex(target.pageIndex);
      }
    }
    setSelectedId(id);
  }, [currentPageIndex]);

  const handleDeleteElement = useCallback(
    (id: string) => {
      const next = elements.filter((el) => el.id !== id);
      commitState(next, formValues);
      if (selectedId === id) setSelectedId(null);
    },
    [commitState, elements, formValues, selectedId]
  );

  const handleDuplicateElement = useCallback(
    (id: string) => {
      const curEls = elementsRef.current;
      const curVals = formValuesRef.current;
      const src = curEls.find((el) => el.id === id);
      const page = pages[currentPageIndex];
      if (!src || !page) return;

      const newId = makeId(src.type);
      const offset = src.pageIndex === currentPageIndex ? 16 : 0;
      const cloned: PageElement = {
        ...src,
        id: newId,
        pageIndex: currentPageIndex,
        name: `${src.name} Copy`,
        x: Math.max(0, Math.min(page.widthPt - src.width, src.x + offset)),
        y: Math.max(0, Math.min(page.heightPt - src.height, src.y + offset)),
      };

      commitState([...curEls, cloned], curVals);
      setActiveTool('select');
      setSelectedId(newId);
      if (cloned.type === 'formField') {
        showToast(
          `Duplicated "${cloned.questionLabel || cloned.name}" — shares value via "${cloned.fieldKey}"; style this copy independently`
        );
      } else {
        showToast(`Duplicated "${src.name}"`);
      }
    },
    [commitState, currentPageIndex, pages, showToast]
  );

  const handleLinkFormField = useCallback(
    (id: string, targetFieldKey: string | null) => {
      const curEls = elementsRef.current;
      const curVals = formValuesRef.current;
      const src = curEls.find((el) => el.id === id);
      if (!src || src.type !== 'formField') return;

      if (targetFieldKey === null) {
        const usedKeys = new Set(
          curEls
            .filter((el): el is FormFieldElement => el.type === 'formField')
            .map((el) => el.fieldKey)
        );
        let num = curEls.filter((el) => el.type === 'formField').length + 1;
        while (usedKeys.has(`field_${num}`)) num += 1;
        const nextKey = `field_${num}`;
        const updated = curEls.map((el) =>
          el.id === id && el.type === 'formField'
            ? { ...el, fieldKey: nextKey }
            : el
        );
        commitState(updated, curVals);
        showToast(`Unlinked field — new independent key "${nextKey}"`);
        return;
      }

      const target = curEls.find(
        (el): el is FormFieldElement =>
          el.type === 'formField' && el.fieldKey === targetFieldKey
      );
      if (!target) return;

      const updated = curEls.map((el) =>
        el.id === id && el.type === 'formField'
          ? {
              ...el,
              fieldKey: target.fieldKey,
              fieldType: target.fieldType,
              questionLabel: target.questionLabel,
              description: target.description,
            }
          : el
      );
      commitState(updated, curVals);
      showToast(
        `Linked to "${target.questionLabel || target.fieldKey}" — shares value while keeping this spot's own text format`
      );
    },
    [commitState, showToast]
  );

  // Layer Reordering within current page (while preserving array Z-order)
  const handleReorderLayer = (
    id: string,
    direction: 'up' | 'down' | 'front' | 'back'
  ) => {
    const pageEls = elements.filter((el) => el.pageIndex === currentPageIndex);
    const otherEls = elements.filter((el) => el.pageIndex !== currentPageIndex);
    const idx = pageEls.findIndex((el) => el.id === id);
    if (idx === -1) return;

    const reordered = [...pageEls];
    const [target] = reordered.splice(idx, 1);

    if (direction === 'up') {
      reordered.splice(Math.min(reordered.length, idx + 1), 0, target);
    } else if (direction === 'down') {
      reordered.splice(Math.max(0, idx - 1), 0, target);
    } else if (direction === 'front') {
      reordered.push(target);
    } else if (direction === 'back') {
      reordered.unshift(target);
    }

    commitState([...otherEls, ...reordered], formValues);
  };

  const handleMoveLayerToTarget = (dragId: string, targetId: string) => {
    const pageEls = elements.filter((el) => el.pageIndex === currentPageIndex);
    const otherEls = elements.filter((el) => el.pageIndex !== currentPageIndex);
    const fromIdx = pageEls.findIndex((el) => el.id === dragId);
    const toIdx = pageEls.findIndex((el) => el.id === targetId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

    const reordered = [...pageEls];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    commitState([...otherEls, ...reordered], formValues);
  };

  // Sync ribbon activeStyle when selecting a text/formField element
  useEffect(() => {
    if (!selectedId) return;
    const sel = elements.find((el) => el.id === selectedId);
    if (sel && (sel.type === 'text' || sel.type === 'formField')) {
      setActiveStyle({
        fontFamily: sel.fontFamily,
        fontSize: sel.fontSize,
        bold: sel.bold,
        italic: sel.italic,
        color: sel.color,
        align: sel.align,
      });
    }
  }, [selectedId]);

  const handleStyleChange = (patch: Partial<ActiveTextStyle>) => {
    const nextStyle = { ...activeStyle, ...patch };
    setActiveStyle(nextStyle);

    if (selectedId) {
      const sel = elementsRef.current.find((el) => el.id === selectedId);
      if (sel && (sel.type === 'text' || sel.type === 'formField')) {
        handleUpdateElement(selectedId, patch, true);
      }
    }
  };

  const handleApplyMatchedStyle = (
    style: Pick<
      ActiveTextStyle,
      'fontFamily' | 'fontSize' | 'bold' | 'italic' | 'color'
    >
  ) => {
    const nextStyle: ActiveTextStyle = {
      ...activeStyle,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      bold: style.bold,
      italic: style.italic,
      color: style.color,
    };
    setActiveStyle(nextStyle);

    if (selectedId) {
      const sel = elements.find((el) => el.id === selectedId);
      if (sel && (sel.type === 'text' || sel.type === 'formField')) {
        handleUpdateElement(selectedId, style, true);
      }
    }

    setActiveTool((prev) => (prev === 'eyedropper' ? 'select' : prev));
    showToast(
      `Style matched: ${formatFontFamilyName(style.fontFamily)}${
        style.bold ? ' Bold' : ''
      }${style.italic ? ' Italic' : ''} · ${style.fontSize}pt`
    );
  };

  const handlePickTextSpanStyle = (span: TextSpanInfo) => {
    handleApplyMatchedStyle({
      fontFamily: span.fontFamily,
      fontSize: span.fontSize,
      bold: span.bold,
      italic: span.italic,
      color: span.color,
    });
  };

  // Export final PDF
  const handleExportPdf = async (
    overrideValues?: Record<string, string>
  ) => {
    if (!pdfBytes) return;
    setIsExporting(true);
    try {
      const vals = overrideValues ?? formValues;
      const outBytes = await exportEditedPdf(pdfBytes, elements, vals);
      const outName = fileName.toLowerCase().endsWith('_edited.pdf')
        ? fileName
        : fileName.toLowerCase().endsWith('.pdf')
          ? fileName.replace(/\.pdf$/i, '_edited.pdf')
          : `${fileName}_edited.pdf`;
      const res = await savePdfToOutput(outBytes, outName);
      if (res.mode === 'root') {
        showToast(`Saved to app folder: ${res.fileName}`);
      } else {
        showToast(`Exported ${res.fileName}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF export failed';
      showToast(`Export error: ${msg}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Template management
  const handleSaveCurrentTemplate = async (
    name: string,
    description: string,
    overrideElements?: PageElement[]
  ) => {
    if (!pdfBytes) return;
    const elsToSave = overrideElements ?? elementsRef.current;
    const tpl: DocumentTemplate = {
      id: makeId('tpl'),
      name,
      description,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      pdfBase64: uint8ArrayToBase64(pdfBytes),
      elements: elsToSave,
      pageCount: pages.length,
      fieldCount: elsToSave.filter((el) => el.type === 'formField').length,
    };
    const res = await saveTemplateLocally(tpl);
    await refreshTemplates();
    setHasUnsavedTemplateWork(false);
    if (res.mode === 'folder') {
      showToast(`Saved template to Templates/${res.fileName}`);
    } else {
      showToast(`Saved template "${name}" offline`);
    }
  };

  const runPostSaveAction = async (
    action: null | 'goHome' | 'exitTemplateMode' | 'exportPdf'
  ) => {
    if (action === 'goHome') {
      setPdfBytes(null);
      setPages([]);
      setSelectedId(null);
      setTemplateCreationMode(false);
      setHasUnsavedTemplateWork(false);
    } else if (action === 'exitTemplateMode') {
      setTemplateCreationMode(false);
      setHasUnsavedTemplateWork(false);
      setActiveTool('select');
    } else if (action === 'exportPdf') {
      setTemplateCreationMode(false);
      setHasUnsavedTemplateWork(false);
      await handleExportPdf();
    }
  };

  const handleSaveFromTemplatePrompt = async (
    name: string,
    description: string,
    fieldUpdates: FieldDetailDraft[]
  ) => {
    const updateMap = new Map(fieldUpdates.map((d) => [d.id, d]));
    const updatedEls = elementsRef.current.map((el) => {
      if (el.type !== 'formField') return el;
      const upd = updateMap.get(el.id);
      if (!upd) return el;
      const trimmedLabel = upd.questionLabel.trim();
      const trimmedDesc = upd.description.trim();
      return {
        ...el,
        fieldKey: upd.fieldKey || el.fieldKey,
        questionLabel: trimmedLabel || el.questionLabel,
        description: trimmedDesc || undefined,
      };
    });

    commitState(updatedEls, formValuesRef.current);
    await handleSaveCurrentTemplate(name, description, updatedEls);
    setShowSaveTemplatePromptModal(false);

    const nextAction = pendingPostSaveAction;
    setPendingPostSaveAction(null);
    if (nextAction) {
      await runPostSaveAction(nextAction);
    } else {
      setTemplateCreationMode(false);
      setActiveTool('select');
    }
  };

  const handleLoadTemplate = async (
    tpl: DocumentTemplate,
    openQuestionnaire: boolean
  ) => {
    const bytes = base64ToUint8Array(tpl.pdfBase64);
    const defaultVals: Record<string, string> = {};
    for (const el of tpl.elements) {
      if (el.type === 'formField' && el.defaultValue) {
        defaultVals[el.fieldKey] = el.defaultValue;
      }
    }
    setShowTemplatesModal(false);
    await openPdfBuffer(
      bytes,
      `${tpl.name}.pdf`,
      tpl.elements,
      defaultVals,
      openQuestionnaire
    );
  };

  const handleDeleteTemplate = async (id: string) => {
    await deleteTemplateLocally(id);
    await refreshTemplates();
    showToast('Template deleted');
  };

  const handleImportTemplateFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as DocumentTemplate;
      if (!parsed.pdfBase64 || !Array.isArray(parsed.elements)) {
        throw new Error('Invalid .pdfsurgeon.json template file.');
      }
      const imported: DocumentTemplate = {
        ...parsed,
        id: makeId('tpl'),
        updatedAt: Date.now(),
      };
      await saveTemplateLocally(imported);
      await refreshTemplates();
      await handleLoadTemplate(
        imported,
        imported.elements.some((el) => el.type === 'formField')
      );
      showToast(`Imported template "${imported.name}"`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to import template';
      showToast(msg);
    }
  };

  // Analyze marquee selection whenever box or BG tolerance changes
  const activePageForMarquee = pages[currentPageIndex] || null;
  useEffect(() => {
    if (!marqueeRect || !activePageForMarquee) {
      setMarqueeAnalysis(null);
      return;
    }
    let cancelled = false;
    analyzeMarqueeSelection(activePageForMarquee, marqueeRect, bgTolerance)
      .then((res) => {
        if (!cancelled) setMarqueeAnalysis(res);
      })
      .catch(() => {
        if (!cancelled) setMarqueeAnalysis(null);
      });
    return () => {
      cancelled = true;
    };
  }, [marqueeRect, bgTolerance, activePageForMarquee]);

  // Clear marquee when leaving Cut/Move tool or switching pages
  useEffect(() => {
    if (activeTool !== 'cutout') {
      setMarqueeRect(null);
      setMarqueeAnalysis(null);
    }
  }, [activeTool, currentPageIndex]);

  const handleCutAndMoveMarquee = useCallback((): string | null => {
    if (!marqueeRect || !marqueeAnalysis) return null;
    const bgCount = elements.filter((el) => el.type === 'whiteout').length + 1;
    const cutoutCount = elements.filter((el) => el.type === 'image').length + 1;

    const bgPatch: WhiteoutElement = {
      id: makeId('whiteout'),
      type: 'whiteout',
      pageIndex: currentPageIndex,
      name: `BG Patch ${bgCount}`,
      x: marqueeRect.x,
      y: marqueeRect.y,
      width: marqueeRect.width,
      height: marqueeRect.height,
      visible: true,
      locked: false,
      fillColor: marqueeAnalysis.backgroundColor,
      opacity: 1,
    };

    const cutoutId = makeId('cutout');
    const cutoutEl: ImageElement = {
      id: cutoutId,
      type: 'image',
      pageIndex: currentPageIndex,
      name: `Cutout ${cutoutCount}`,
      x: marqueeRect.x,
      y: marqueeRect.y,
      width: marqueeRect.width,
      height: marqueeRect.height,
      visible: true,
      locked: false,
      dataUrl: marqueeAnalysis.cutoutDataUrl,
      aspectRatio: marqueeRect.width / marqueeRect.height,
      lockAspectRatio: true,
      opacity: 1,
    };

    commitState([...elements, bgPatch, cutoutEl], formValues);
    setMarqueeRect(null);
    setMarqueeAnalysis(null);
    setActiveTool('select');
    setSelectedId(cutoutId);
    showToast('Cut foreground — drag to move anywhere');
    return cutoutId;
  }, [
    marqueeRect,
    marqueeAnalysis,
    elements,
    currentPageIndex,
    commitState,
    formValues,
    showToast,
  ]);

  const handleCopyMarquee = useCallback(async () => {
    if (!marqueeRect || !marqueeAnalysis) return;
    setClipboardItem({
      kind: 'cutout',
      dataUrl: marqueeAnalysis.cutoutDataUrl,
      width: marqueeRect.width,
      height: marqueeRect.height,
      x: marqueeRect.x,
      y: marqueeRect.y,
    });
    const mode = await copyCutoutToSystemClipboard(
      marqueeAnalysis.cutoutDataUrl,
      marqueeAnalysis.extractedText?.text
    );
    if (mode === 'image+text') {
      showToast('Copied foreground cutout & text to clipboard');
    } else if (mode === 'image') {
      showToast('Copied transparent cutout image to clipboard');
    } else {
      showToast('Copied cutout (press Ctrl+V or Paste inside PDF Surgeon)');
    }
  }, [marqueeRect, marqueeAnalysis, showToast]);

  const handleDeleteMarquee = useCallback(() => {
    if (!marqueeRect || !marqueeAnalysis) return;
    const bgCount = elements.filter((el) => el.type === 'whiteout').length + 1;
    const bgPatch: WhiteoutElement = {
      id: makeId('whiteout'),
      type: 'whiteout',
      pageIndex: currentPageIndex,
      name: `BG Patch ${bgCount}`,
      x: marqueeRect.x,
      y: marqueeRect.y,
      width: marqueeRect.width,
      height: marqueeRect.height,
      visible: true,
      locked: false,
      fillColor: marqueeAnalysis.backgroundColor,
      opacity: 1,
    };

    if (templateCreationMode) {
      const existingKeys = new Set(
        elements
          .filter((el): el is FormFieldElement => el.type === 'formField')
          .map((el) => el.fieldKey)
      );
      let fieldNum = elements.filter((el) => el.type === 'formField').length + 1;
      while (existingKeys.has(`field_${fieldNum}`)) {
        fieldNum += 1;
      }
      const matched = matchTextStyleUnderRect(
        pages[currentPageIndex],
        marqueeRect,
        activeStyle
      );
      const autoField: FormFieldElement = {
        id: makeId('field'),
        type: 'formField',
        pageIndex: currentPageIndex,
        name: `Field ${fieldNum}`,
        x: marqueeRect.x,
        y: marqueeRect.y,
        width: marqueeRect.width,
        height: marqueeRect.height,
        visible: true,
        locked: false,
        fieldKey: `field_${fieldNum}`,
        questionLabel: `Field ${fieldNum}`,
        description: '',
        placeholder: '',
        defaultValue: '',
        fieldType: matched.fieldType,
        required: false,
        showBoxBorder: false,
        fontFamily: matched.fontFamily,
        fontSize: matched.fontSize,
        bold: matched.bold,
        italic: matched.italic,
        color: matched.color,
        align: matched.align,
      };
      commitState([...elements, bgPatch, autoField], formValues);
      setMarqueeRect(null);
      setMarqueeAnalysis(null);
      setSelectedId(autoField.id);
      setHasUnsavedTemplateWork(true);
      showToast('Whited out & placed matching form field');
      return;
    }

    commitState([...elements, bgPatch], formValues);
    setMarqueeRect(null);
    setMarqueeAnalysis(null);
    setSelectedId(bgPatch.id);
    setPendingWhiteout({
      pageIndex: currentPageIndex,
      x: marqueeRect.x,
      y: marqueeRect.y,
      width: marqueeRect.width,
      height: marqueeRect.height,
    });
    showToast('Deleted foreground while keeping background intact');
  }, [
    marqueeRect,
    marqueeAnalysis,
    elements,
    currentPageIndex,
    templateCreationMode,
    pages,
    activeStyle,
    commitState,
    formValues,
    showToast,
  ]);

  const handleCutMarqueeToClipboard = useCallback(async () => {
    if (!marqueeRect || !marqueeAnalysis) return;
    await handleCopyMarquee();
    handleDeleteMarquee();
    showToast('Cut foreground to clipboard — press Ctrl+V to paste');
  }, [marqueeRect, marqueeAnalysis, handleCopyMarquee, handleDeleteMarquee, showToast]);

  const handleConvertMarqueeToText = useCallback(() => {
    if (!marqueeRect || !marqueeAnalysis || !marqueeAnalysis.extractedText) return;
    const ext = marqueeAnalysis.extractedText;
    const bgCount = elements.filter((el) => el.type === 'whiteout').length + 1;
    const textCount = elements.filter((el) => el.type === 'text').length + 1;

    const bgPatch: WhiteoutElement = {
      id: makeId('whiteout'),
      type: 'whiteout',
      pageIndex: currentPageIndex,
      name: `BG Patch ${bgCount}`,
      x: marqueeRect.x,
      y: marqueeRect.y,
      width: marqueeRect.width,
      height: marqueeRect.height,
      visible: true,
      locked: false,
      fillColor: marqueeAnalysis.backgroundColor,
      opacity: 1,
    };

    const textId = makeId('text');
    const textEl: TextElement = {
      id: textId,
      type: 'text',
      pageIndex: currentPageIndex,
      name: `Extracted Text ${textCount}`,
      x: marqueeRect.x,
      y: marqueeRect.y,
      width: Math.max(marqueeRect.width, 60),
      height: Math.max(marqueeRect.height, ext.fontSize * 1.6),
      visible: true,
      locked: false,
      text: ext.text,
      fontFamily: ext.fontFamily,
      fontSize: ext.fontSize,
      bold: ext.bold,
      italic: ext.italic,
      color: ext.color,
      align: 'left',
    };

    commitState([...elements, bgPatch, textEl], formValues);
    setMarqueeRect(null);
    setMarqueeAnalysis(null);
    setActiveTool('select');
    setSelectedId(textId);
    showToast('Converted to editable text — double-click to edit or drag to move');
  }, [marqueeRect, marqueeAnalysis, elements, currentPageIndex, commitState, formValues, showToast]);

  const handlePaste = useCallback(() => {
    if (!clipboardItem || !pages[currentPageIndex]) return;
    const page = pages[currentPageIndex];

    if (clipboardItem.kind === 'cutout') {
      const id = makeId('cutout');
      const offset = 16;
      const x = Math.min(page.widthPt - clipboardItem.width, clipboardItem.x + offset);
      const y = Math.min(page.heightPt - clipboardItem.height, clipboardItem.y + offset);
      const cutoutEl: ImageElement = {
        id,
        type: 'image',
        pageIndex: currentPageIndex,
        name: `Pasted Cutout`,
        x: Math.max(0, x),
        y: Math.max(0, y),
        width: clipboardItem.width,
        height: clipboardItem.height,
        visible: true,
        locked: false,
        dataUrl: clipboardItem.dataUrl,
        aspectRatio: clipboardItem.width / clipboardItem.height,
        lockAspectRatio: true,
        opacity: 1,
      };
      commitState([...elements, cutoutEl], formValues);
      setActiveTool('select');
      setSelectedId(id);
      showToast('Pasted cutout onto page');
    } else {
      const src = clipboardItem.element;
      const id = makeId(src.type);
      const offset = src.pageIndex === currentPageIndex ? 16 : 0;
      const cloned: PageElement = {
        ...src,
        id,
        pageIndex: currentPageIndex,
        name: `${src.name} Copy`,
        x: Math.max(0, Math.min(page.widthPt - src.width, src.x + offset)),
        y: Math.max(0, Math.min(page.heightPt - src.height, src.y + offset)),
      };
      commitState([...elements, cloned], formValues);
      setActiveTool('select');
      setSelectedId(id);
      if (cloned.type === 'formField') {
        showToast(
          `Pasted linked form field "${cloned.questionLabel || cloned.fieldKey}"`
        );
      } else {
        showToast('Pasted layer');
      }
    }
  }, [clipboardItem, pages, currentPageIndex, elements, formValues, commitState, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (isTyping) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (isTyping) return;
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isTyping || !pdfBytes) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (marqueeRect && marqueeAnalysis) {
          e.preventDefault();
          handleCopyMarquee();
          return;
        }
        if (selectedId) {
          const sel = elements.find((el) => el.id === selectedId);
          if (sel) {
            e.preventDefault();
            setClipboardItem({ kind: 'element', element: { ...sel } });
            showToast(`Copied "${sel.name}"`);
            return;
          }
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
        if (marqueeRect && marqueeAnalysis) {
          e.preventDefault();
          handleCutMarqueeToClipboard();
          return;
        }
        if (selectedId) {
          const sel = elements.find((el) => el.id === selectedId);
          if (sel) {
            e.preventDefault();
            setClipboardItem({ kind: 'element', element: { ...sel } });
            handleDeleteElement(sel.id);
            showToast(`Cut "${sel.name}"`);
            return;
          }
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (selectedId) {
          e.preventDefault();
          handleDuplicateElement(selectedId);
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (clipboardItem) {
          e.preventDefault();
          handlePaste();
          return;
        }
      }

      if (e.key === 'Escape') {
        if (showSaveTemplatePromptModal) {
          setShowSaveTemplatePromptModal(false);
          setPendingPostSaveAction(null);
        } else if (showTemplateOfferModal) {
          setShowTemplateOfferModal(false);
        } else if (pendingWhiteout) {
          setPendingWhiteout(null);
        } else if (marqueeRect) {
          setMarqueeRect(null);
          setMarqueeAnalysis(null);
        } else {
          setSelectedId(null);
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (marqueeRect && marqueeAnalysis) {
          e.preventDefault();
          handleDeleteMarquee();
          return;
        }
        if (selectedId) {
          e.preventDefault();
          handleDeleteElement(selectedId);
          return;
        }
      }

      if (
        selectedId &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        const sel = elements.find((el) => el.id === selectedId);
        if (!sel || sel.locked) return;
        e.preventDefault();
        const step = e.shiftKey ? 8 : e.altKey ? 0.25 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        handleUpdateElement(
          selectedId,
          { x: Math.max(0, sel.x + dx), y: Math.max(0, sel.y + dy) },
          true
        );
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'v') setActiveTool('select');
      else if (lower === 'x') setActiveTool('cutout');
      else if (lower === 'w') setActiveTool('whiteout');
      else if (lower === 't') setActiveTool('text');
      else if (lower === 'f') setActiveTool('formField');
      else if (lower === 'i') setActiveTool('eyedropper');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    pdfBytes,
    selectedId,
    elements,
    marqueeRect,
    marqueeAnalysis,
    clipboardItem,
    handleUndo,
    handleRedo,
    handleDeleteElement,
    handleDuplicateElement,
    handleCopyMarquee,
    handleCutMarqueeToClipboard,
    handleDeleteMarquee,
    handlePaste,
    pendingWhiteout,
    showTemplateOfferModal,
    showSaveTemplatePromptModal,
    showToast,
  ]);

  const currentPage = pages[currentPageIndex] || null;
  const formFieldCount = elements.filter((el) => el.type === 'formField').length;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#EEF2F6] text-slate-900">
      {/* Hidden File Pickers */}
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleOpenPdfFile(file);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImageFileSelected(file);
          e.target.value = '';
        }}
      />

      <TopBar
        hasDocument={!!currentPage}
        fileName={fileName}
        currentPage={currentPageIndex}
        totalPages={pages.length}
        zoom={zoom}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        isExporting={isExporting}
        isInstallable={isInstallable}
        onOpenFileClick={() => pdfInputRef.current?.click()}
        onNewBlank={() => handleCreateBlankPdf('letter')}
        onOpenTemplates={() => setShowTemplatesModal(true)}
        onOpenWebSearch={() => setShowWebSearchModal(true)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onZoomChange={setZoom}
        onExportPdf={() => {
          if (templateCreationMode && hasUnsavedTemplateWork) {
            setPendingPostSaveAction('exportPdf');
            setShowSaveTemplatePromptModal(true);
            return;
          }
          handleExportPdf();
        }}
        onOpenPortableGuide={() => setShowPortableModal(true)}
        onOpenHelp={() => setShowHelpModal(true)}
        onTriggerInstall={() => {
          install();
        }}
        onGoHome={() => {
          if (templateCreationMode && hasUnsavedTemplateWork) {
            setPendingPostSaveAction('goHome');
            setShowSaveTemplatePromptModal(true);
            return;
          }
          setPdfBytes(null);
          setPages([]);
          setSelectedId(null);
          setTemplateCreationMode(false);
          setHasUnsavedTemplateWork(false);
        }}
      />

      {currentPage ? (
        <>
          <ToolRibbon
            activeTool={activeTool}
            onSelectTool={setActiveTool}
            onInsertImageClick={() => {
              replaceImageTargetIdRef.current = null;
              imageInputRef.current?.click();
            }}
            activeStyle={activeStyle}
            onStyleChange={handleStyleChange}
            hasActiveSnap={snapToGrid || snapToGuides}
            onOpenSettings={() => setShowSettingsModal(true)}
            formFieldCount={formFieldCount}
            canPaste={!!clipboardItem}
            onPaste={handlePaste}
            onOpenQuestionnaire={() => setShowQuestionnaireModal(true)}
            onSaveAsTemplate={() => {
              if (templateCreationMode) {
                setPendingPostSaveAction(null);
                setShowSaveTemplatePromptModal(true);
              } else {
                setShowTemplatesModal(true);
              }
            }}
            templateCreationMode={templateCreationMode}
            onToggleTemplateMode={() => {
              if (templateCreationMode) {
                if (hasUnsavedTemplateWork) {
                  setPendingPostSaveAction('exitTemplateMode');
                  setShowSaveTemplatePromptModal(true);
                } else {
                  setTemplateCreationMode(false);
                  setActiveTool('select');
                }
              } else {
                setTemplateCreationMode(true);
                setActiveTool('whiteout');
                showToast('Template Mode ON — white out areas to add matched Form Fields');
              }
            }}
          />

          {templateCreationMode && (
            <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-blue-950 flex flex-wrap items-center gap-2">
                <span className="font-semibold">Template Creation Mode</span>
                <span className="text-blue-800">
                  Draw Whiteout boxes over areas to replace — matching Form Fields are created automatically (skip details now and edit anytime later).
                </span>
                <span className="font-mono-tabular text-[11px] text-blue-700">
                  ({formFieldCount} {formFieldCount === 1 ? 'field' : 'fields'})
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (hasUnsavedTemplateWork) {
                      setPendingPostSaveAction('exitTemplateMode');
                      setShowSaveTemplatePromptModal(true);
                    } else {
                      setTemplateCreationMode(false);
                      setActiveTool('select');
                    }
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100 rounded-md transition-colors cursor-pointer"
                >
                  Exit Mode
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingPostSaveAction(null);
                    setShowSaveTemplatePromptModal(true);
                  }}
                  className="px-3 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer"
                >
                  Done — Save to Templates
                </button>
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 flex relative">
            <LeftSidebar
              pages={pages}
              currentPageIndex={currentPageIndex}
              detectedStyles={detectedStyles}
              activeStyle={activeStyle}
              onSelectPage={(idx) => {
                setCurrentPageIndex(idx);
                setSelectedId(null);
              }}
              onAddBlankPage={handleAddBlankPage}
              onDuplicatePage={handleDuplicatePage}
              onDeletePage={handleDeletePage}
              onApplyDetectedStyle={(style) => handleApplyMatchedStyle(style)}
              onActivateEyedropper={() => setActiveTool('eyedropper')}
            />

            <PdfCanvasWorkspace
              page={currentPage}
              elements={elements}
              selectedId={selectedId}
              activeTool={activeTool}
              activeStyle={activeStyle}
              zoom={zoom}
              snapToGrid={snapToGrid}
              showAlignmentGuides={showAlignmentGuides}
              snapToGuides={snapToGuides}
              formValues={formValues}
              marqueeRect={marqueeRect}
              marqueeAnalysis={marqueeAnalysis}
              bgTolerance={bgTolerance}
              onSelectElement={setSelectedId}
              onCreateElement={handleCreateElement}
              onPreviewUpdateElement={handlePreviewUpdateElement}
              onCommitHistorySnapshot={commitCurrentSnapshot}
              onPickTextSpanStyle={handlePickTextSpanStyle}
              onToggleCheckboxField={(key, cur) => {
                const nextVals = {
                  ...formValues,
                  [key]: cur === 'true' ? 'false' : 'true',
                };
                commitState(elements, nextVals);
              }}
              onMarqueeChange={setMarqueeRect}
              onBgToleranceChange={setBgTolerance}
              onCutAndMoveMarquee={handleCutAndMoveMarquee}
              onCopyMarquee={handleCopyMarquee}
              onDeleteMarquee={handleDeleteMarquee}
              onConvertMarqueeToText={handleConvertMarqueeToText}
            />

            <RightInspector
              elements={elements}
              currentPageIndex={currentPageIndex}
              pageWidthPt={currentPage.widthPt}
              pageHeightPt={currentPage.heightPt}
              selectedId={selectedId}
              formValues={formValues}
              detectedStyles={detectedStyles}
              isEyedropperActive={activeTool === 'eyedropper'}
              onSelectElement={handleSelectElementWithPage}
              onUpdateElement={handleUpdateElement}
              onDeleteElement={handleDeleteElement}
              onDuplicateElement={handleDuplicateElement}
              onLinkFormField={handleLinkFormField}
              onReorderLayer={handleReorderLayer}
              onMoveLayerToTarget={handleMoveLayerToTarget}
              onReplaceImageClick={(id) => {
                replaceImageTargetIdRef.current = id;
                imageInputRef.current?.click();
              }}
              onUpdateFormValue={(fieldKey, val) => {
                const nextVals = { ...formValues, [fieldKey]: val };
                commitState(elements, nextVals);
              }}
              onOpenQuestionnaire={() => setShowQuestionnaireModal(true)}
              onActivateEyedropper={() => setActiveTool('eyedropper')}
              onApplyDetectedStyle={(style) => handleApplyMatchedStyle(style)}
            />
          </div>
        </>
      ) : (
        <WelcomeScreen
          templates={templates}
          onOpenFileClick={() => pdfInputRef.current?.click()}
          onDropPdfFile={handleOpenPdfFile}
          onCreateBlankPdf={handleCreateBlankPdf}
          onLoadSampleDocument={handleLoadSampleDocument}
          onOpenTemplatesModal={() => setShowTemplatesModal(true)}
          onOpenWebSearch={() => setShowWebSearchModal(true)}
          onLoadTemplate={handleLoadTemplate}
        />
      )}

      {/* Loading Overlay */}
      {isLoadingDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] flex items-center justify-center">
          <div className="bg-white border border-slate-200 rounded-xl px-6 py-4 shadow-xl text-sm font-medium text-slate-800">
            Rendering PDF pages locally...
          </div>
        </div>
      )}

      {/* Brief Action Toast */}
      {toastMessage && (
        <div className="fixed bottom-4 right-4 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg border border-slate-700 flex items-center gap-3">
          <span>{toastMessage}</span>
          {isDesktopExecutable() && toastMessage.startsWith('Saved ') && (
            <button
              type="button"
              onClick={() =>
                toastMessage.includes('Templates/')
                  ? openTemplatesDirectory()
                  : openAppRootDirectory()
              }
              className="text-blue-300 hover:text-blue-200 underline underline-offset-2 cursor-pointer"
            >
              {toastMessage.includes('Templates/')
                ? 'Open Templates Folder'
                : 'Open Folder'}
            </button>
          )}
        </div>
      )}

      {/* Modals */}
      <QuestionnaireModal
        isOpen={showQuestionnaireModal}
        elements={elements}
        formValues={formValues}
        onClose={() => setShowQuestionnaireModal(false)}
        onApplyAnswers={async (answers, alsoExport) => {
          commitState(elements, answers);
          setShowQuestionnaireModal(false);
          if (alsoExport) {
            await handleExportPdf(answers);
          } else {
            showToast('Worksheet values populated into document');
          }
        }}
      />

      <TemplatesModal
        isOpen={showTemplatesModal}
        hasActiveDocument={!!currentPage}
        defaultSaveName={fileName}
        templates={templates}
        onClose={() => setShowTemplatesModal(false)}
        onSaveCurrentTemplate={handleSaveCurrentTemplate}
        onLoadTemplate={handleLoadTemplate}
        onDeleteTemplate={handleDeleteTemplate}
        onImportTemplateFile={handleImportTemplateFile}
        onNotify={showToast}
      />

      <PortableGuideModal
        isOpen={showPortableModal}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        onTriggerInstall={() => {
          install();
          setShowPortableModal(false);
        }}
        onClose={() => setShowPortableModal(false)}
      />

      <EditorSettingsModal
        isOpen={showSettingsModal}
        showAlignmentGuides={showAlignmentGuides}
        snapToGuides={snapToGuides}
        snapToGrid={snapToGrid}
        onChangeShowAlignmentGuides={setShowAlignmentGuides}
        onChangeSnapToGuides={setSnapToGuides}
        onChangeSnapToGrid={setSnapToGrid}
        onClose={() => setShowSettingsModal(false)}
      />

      <HelpModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
      />

      <WebPdfSearchModal
        isOpen={showWebSearchModal}
        onClose={() => setShowWebSearchModal(false)}
        onOpenPdfBytes={async (bytes, name) => {
          await openPdfBuffer(bytes, name);
        }}
        onDiscardLoadedPdfIfMatches={(discardedName) => {
          if (fileName === discardedName) {
            setPdfBytes(null);
            setPages([]);
            setElements([]);
            setSelectedId(null);
          }
        }}
        onNotify={showToast}
      />

      <WhiteoutFollowUpModal
        target={pendingWhiteout}
        onAddFormField={() => handleConfirmWhiteoutFollowUp('formField')}
        onAddTextBox={() => handleConfirmWhiteoutFollowUp('text')}
        onDismiss={() => setPendingWhiteout(null)}
      />

      <TemplateOfferModal
        isOpen={showTemplateOfferModal}
        fileName={fileName}
        pageCount={pages.length}
        onAcceptTemplateMode={() => {
          setShowTemplateOfferModal(false);
          setTemplateCreationMode(true);
          setActiveTool('whiteout');
          showToast(
            'Template Mode active — white out areas to auto-create matched Form Fields'
          );
        }}
        onDeclineTemplateMode={() => {
          setShowTemplateOfferModal(false);
          setTemplateCreationMode(false);
        }}
      />

      <SaveTemplatePromptModal
        isOpen={showSaveTemplatePromptModal}
        defaultName={fileName}
        elements={elements}
        isExitFlow={pendingPostSaveAction !== null}
        onSaveTemplate={handleSaveFromTemplatePrompt}
        onSkipAndProceed={async () => {
          const nextAction = pendingPostSaveAction;
          setShowSaveTemplatePromptModal(false);
          setPendingPostSaveAction(null);
          await runPostSaveAction(nextAction);
        }}
        onClose={() => {
          setShowSaveTemplatePromptModal(false);
          setPendingPostSaveAction(null);
        }}
      />
    </div>
  );
}
