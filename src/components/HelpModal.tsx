import React from 'react';
import {
  ClipboardList,
  Eraser,
  FileInput,
  Globe,
  HelpCircle,
  ImagePlus,
  Keyboard,
  Layers,
  LayoutTemplate,
  MousePointer2,
  PanelLeftClose,
  Pipette,
  Scissors,
  SlidersHorizontal,
  Type,
  X,
} from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FeatureGuideItem {
  title: string;
  shortcut?: string;
  icon: React.ReactNode;
  description: string;
}

const TOOL_GUIDES: FeatureGuideItem[] = [
  {
    title: 'Select, Drag & Resize',
    shortcut: 'V',
    icon: <MousePointer2 className="w-4 h-4 text-blue-600" />,
    description:
      'Click any element to move or resize it. Items drop freely wherever you place them by default while showing dashed red alignment guides against nearby PDF text and layers. Use the Properties panel for 0.5pt precision or Arrow keys to nudge.',
  },
  {
    title: 'Cut / Move Foreground (Keep Background)',
    shortcut: 'X',
    icon: <Scissors className="w-4 h-4 text-blue-600" />,
    description:
      'Drag a box around text or graphics to lift foreground ink while leaving the underlying background intact. Choose Cut & Move to drag it elsewhere, Copy (Ctrl+C) / Paste (Ctrl+V), Delete (Del), Edit Text to convert it into an editable text box, or adjust the BG slider to fine-tune background removal.',
  },
  {
    title: 'Whiteout Box',
    shortcut: 'W',
    icon: <Eraser className="w-4 h-4 text-slate-700" />,
    description:
      'Drag a rectangle (or click to place a default box) to cover existing PDF content. After whiting out an area, you will be asked whether to add a matching-size Form Field or Text Box on top, which can then be moved or resized freely.',
  },
  {
    title: 'Insert & Format Text',
    shortcut: 'T',
    icon: <Type className="w-4 h-4 text-blue-600" />,
    description:
      'Place a text box and double-click inside to type. Change font family, point size, bold, italic, alignment, ink color, or opaque white backing. Use Output Style (Match Sample) in the right inspector to match existing PDF text formatting.',
  },
  {
    title: 'Insert Image from Device',
    icon: <ImagePlus className="w-4 h-4 text-emerald-600" />,
    description:
      'Import local PNG, JPG, WebP, or GIF images onto the current page. Lock or unlock aspect ratio, resize freely, adjust opacity, or replace the image while keeping its placement.',
  },
  {
    title: 'Match Font Eyedropper & Font Detector',
    shortcut: 'I',
    icon: <Pipette className="w-4 h-4 text-blue-600" />,
    description:
      'Click Match Font (or Pick Sample on a Text or Form Field), then click any text directly on the PDF page to copy its exact font, size, bold/italic weight, and color. All detected document styles also appear in the left Fonts tab and Output Style dropdown.',
  },
  {
    title: 'Template Creation Mode & Form Fields',
    shortcut: 'F',
    icon: <FileInput className="w-4 h-4 text-amber-600" />,
    description:
      'When opening a local PDF, choose Yes, Make Template (or toggle Template Mode) to start with Whiteout selected. Every whited-out box automatically places a matching-size Form Field whose font, size, weight, and color match the text underneath. Use Duplicate (Same Value) or Ctrl+D (or Link to another field) to repeat one value across multiple spots while keeping each copy’s own bold, italic, font, size, color, and alignment, and save to the Templates folder when done.',
  },
  {
    title: 'Template Worksheet Auto-Fill',
    icon: <ClipboardList className="w-4 h-4 text-blue-600" />,
    description:
      'Calling a saved template opens a Worksheet listing each Form Field and its description (if provided) with a blank input box. Enter new values once to populate the PDF and export.',
  },
  {
    title: 'Layer Z-Order Editor',
    icon: <Layers className="w-4 h-4 text-slate-700" />,
    description:
      'Use the right Layers panel (ordered Top to Bottom) to drag layers or click Front / Up / Down / Back buttons so whiteouts, cutouts, images, text, and form fields stack in the exact order you want. Toggle visibility or lock individual layers.',
  },
  {
    title: 'Collapsible Pages & Fonts Panel',
    icon: <PanelLeftClose className="w-4 h-4 text-slate-700" />,
    description:
      'Click the collapse button in the left Pages & Fonts header to hide page thumbnails when you need extra workspace room, and click the edge expand button to bring it back. Add blank pages, duplicate, or delete pages from the Pages tab.',
  },
  {
    title: 'Alignment & Snap Settings',
    icon: <SlidersHorizontal className="w-4 h-4 text-slate-700" />,
    description:
      'Open Settings in the tool ribbon to toggle Show Text Alignment Guidelines (on by default), Snap to Alignment Guidelines (off by default), and Snap to 4pt Grid (off by default).',
  },
  {
    title: 'Offline Portable Saving & Templates Folder',
    icon: <LayoutTemplate className="w-4 h-4 text-slate-700" />,
    description:
      'All PDF rendering, font detection, editing, and exporting happens offline on your device. When running as the Windows portable .exe, exported PDFs (*_edited.pdf) save directly to the .exe root folder and reusable templates save inside the root Templates folder.',
  },
  {
    title: 'Online PDF Finder (By Filename)',
    icon: <Globe className="w-4 h-4 text-blue-600" />,
    description:
      'Optional online tool (Find PDF) that searches public document archives (Internet Archive & Wikimedia Commons) strictly for .pdf files by name. Open a file in temporary memory first, then choose Save to Drive or Delete to discard it or remove a saved file from disk.',
  },
];

const SHORTCUTS: [string, string][] = [
  ['V / X / W / T / F / I', 'Switch between Select, Cut/Move, Whiteout, Text, Form Field, Match Font'],
  ['Ctrl + Z / Ctrl + Y', 'Undo / Redo (also Ctrl + Shift + Z)'],
  ['Ctrl + C / Ctrl + X / Ctrl + V', 'Copy / Cut / Paste selected layer or marquee cutout'],
  ['Ctrl + D', 'Duplicate selected layer (repeats same Form Field value)'],
  ['Arrow Keys', 'Nudge selected item by 1pt'],
  ['Shift + Arrow Keys', 'Nudge selected item by 8pt'],
  ['Alt + Arrow Keys', 'Micro-nudge selected item by 0.25pt'],
  ['Delete / Backspace', 'Delete selected layer or foreground inside marquee'],
  ['Esc', 'Cancel marquee selection, exit text edit, or clear selection'],
];

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-blue-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                PDF Surgeon — Feature Guide &amp; Shortcuts
              </h2>
              <p className="text-xs text-slate-500">
                Overview of all editing tools, template workflows, and offline file behavior.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
            aria-label="Close help"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {TOOL_GUIDES.map((item) => (
              <div
                key={item.title}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0">{item.icon}</span>
                    <h3 className="text-xs font-semibold text-slate-900">
                      {item.title}
                    </h3>
                  </div>
                  {item.shortcut && (
                    <kbd className="px-1.5 py-0.5 text-[10px] font-mono-tabular font-semibold text-slate-700 bg-white border border-slate-300 rounded">
                      {item.shortcut}
                    </kbd>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          {/* Keyboard Shortcuts */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center gap-1.5 mb-2.5">
              <Keyboard className="w-4 h-4 text-slate-700" />
              <h3 className="text-xs font-semibold text-slate-900">
                Keyboard Shortcuts
              </h3>
            </div>
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden">
              {SHORTCUTS.map(([keys, desc]) => (
                <div
                  key={keys}
                  className="px-3.5 py-2 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <span className="font-mono-tabular font-semibold text-slate-800">
                    {keys}
                  </span>
                  <span className="text-slate-600 text-[11px]">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
