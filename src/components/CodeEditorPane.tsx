import React, { useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { FileCode2, RotateCcw, Crosshair, ShieldAlert } from 'lucide-react';
import type { ProctorEventType, ProctorSeverity } from '../../shared/types.js';

const forensicTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#0B0E14',
      color: '#E2E8F0',
    },
    '.cm-content': {
      caretColor: '#F59E0B',
      fontFamily: '"JetBrains Mono", monospace',
      paddingTop: '10px',
      paddingBottom: '10px',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#F59E0B',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
      {
        backgroundColor: 'rgba(245, 158, 11, 0.22)',
      },
    '.cm-gutters': {
      backgroundColor: '#0E121A',
      color: '#475569',
      borderRight: '1px solid #1E293B',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#141923',
      color: '#F59E0B',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(20, 25, 35, 0.65)',
    },
  },
  { dark: true }
);

const forensicHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: '#F59E0B' },
  { tag: [tags.name, tags.deleted, tags.character, tags.macroName], color: '#E2E8F0' },
  { tag: [tags.function(tags.variableName), tags.labelName], color: '#38BDF8' },
  { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: '#F472B6' },
  { tag: [tags.definition(tags.name), tags.separator], color: '#CBD5E1' },
  { tag: [tags.typeName, tags.className, tags.number, tags.changed, tags.annotation, tags.modifier, tags.self, tags.namespace], color: '#FB923C' },
  { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape, tags.regexp, tags.link, tags.special(tags.string)], color: '#94A3B8' },
  { tag: [tags.meta, tags.comment], color: '#64748B', fontStyle: 'italic' },
  { tag: tags.string, color: '#34D399' },
  { tag: tags.atom, color: '#A78BFA' },
  { tag: tags.tagName, color: '#60A5FA' },
  { tag: tags.attributeName, color: '#FBBF24' },
]);

function createHintLineExtension(targetLine: number | null) {
  if (!targetLine || targetLine < 1) return [];
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = this.build(view);
      }
      update(update: ViewUpdate) {
        if (update.docChanged) {
          this.decorations = this.build(update.view);
        }
      }
      build(view: EditorView) {
        if (targetLine < 1 || targetLine > view.state.doc.lines) {
          return Decoration.none;
        }
        const line = view.state.doc.line(targetLine);
        return Decoration.set([
          Decoration.line({ attributes: { class: 'cm-hint-line' } }).range(line.from),
        ]);
      }
    },
    { decorations: (v) => v.decorations }
  );
}

interface CodeEditorPaneProps {
  files: Record<string, string>;
  activeFile: string;
  onSelectFile: (filename: string) => void;
  onChangeCode: (filename: string, nextCode: string) => void;
  onResetFile: (filename: string) => void;
  highlightedFile?: string | null;
  highlightedLine?: number | null;
  buggyFileHint?: string | null;
  onProctorAlert?: (
    type: ProctorEventType,
    severity: ProctorSeverity,
    detail: string
  ) => void;
}

export function CodeEditorPane({
  files,
  activeFile,
  onSelectFile,
  onChangeCode,
  onResetFile,
  highlightedFile,
  highlightedLine,
  buggyFileHint,
  onProctorAlert,
}: CodeEditorPaneProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [lockToast, setLockToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevLenRef = useRef<Record<string, number>>({});
  const skipBurstRef = useRef(false);

  const showLockToast = (msg: string) => {
    setLockToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setLockToast(null), 2600);
  };

  const fileNames = Object.keys(files);
  const currentCode = files[activeFile] ?? '';
  if (prevLenRef.current[activeFile] === undefined) {
    prevLenRef.current[activeFile] = currentCode.length;
  }

  const activeHintLine =
    highlightedFile === activeFile && highlightedLine ? highlightedLine : null;

  const extensions = useMemo(() => {
    const proctorDomHandlers = EditorView.domEventHandlers({
      copy(event) {
        event.preventDefault();
        showLockToast('Copying exhibit code is blocked (No-AI Rule).');
        onProctorAlert?.(
          'COPY_BLOCKED',
          'medium',
          `Blocked copy attempt in ${activeFile}`
        );
        return true;
      },
      cut(event) {
        event.preventDefault();
        showLockToast('Cutting exhibit code is blocked (No-AI Rule).');
        onProctorAlert?.(
          'COPY_BLOCKED',
          'medium',
          `Blocked cut attempt in ${activeFile}`
        );
        return true;
      },
      paste(event) {
        event.preventDefault();
        showLockToast('External paste disabled — Rule 2.3: type your fix yourself.');
        onProctorAlert?.(
          'PASTE_BLOCKED',
          'high',
          `Blocked external paste attempt in ${activeFile}`
        );
        return true;
      },
      contextmenu(event) {
        event.preventDefault();
        return true;
      },
    });

    return [
      javascript({ jsx: true }),
      forensicTheme,
      syntaxHighlighting(forensicHighlight),
      createHintLineExtension(activeHintLine),
      proctorDomHandlers,
    ];
  }, [activeFile, activeHintLine, onProctorAlert]);

  return (
    <div className="flex h-full flex-col bg-[#0B0E14]">
      {/* File Tabs Bar */}
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#101520] px-2 pt-1.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          {fileNames.map((name) => {
            const isActive = name === activeFile;
            const isSuspectFile = buggyFileHint === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  skipBurstRef.current = true;
                  onSelectFile(name);
                  setConfirmReset(false);
                }}
                className={`flex items-center gap-1.5 rounded-t-lg border-x border-t px-3 py-1.5 font-mono text-xs transition-colors ${
                  isActive
                    ? 'border-slate-700 bg-[#0B0E14] text-amber-300 font-semibold'
                    : 'border-transparent bg-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5 text-sky-400" />
                <span>{name}</span>
                {isSuspectFile && (
                  <span
                    className="ml-1 inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300"
                    title="Suspected bug file"
                  >
                    <Crosshair className="h-2.5 w-2.5" />
                    BUG
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 pb-1">
          {activeHintLine && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
              <Crosshair className="h-3 w-3" />
              Line {activeHintLine} Flagged
            </span>
          )}
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1 rounded border border-slate-700 bg-[#141923] px-2 py-1 font-mono text-[11px] text-slate-300 hover:border-amber-500/50 hover:text-amber-300"
              title="Restore this file to original broken starter code"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset File</span>
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  skipBurstRef.current = true;
                  onResetFile(activeFile);
                  setConfirmReset(false);
                }}
                className="rounded bg-red-600 px-2 py-1 font-mono text-[10px] font-bold text-white hover:bg-red-500"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded border border-slate-700 px-2 py-1 font-mono text-[10px] text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* CodeMirror Editor */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {lockToast && (
          <div className="toast-enter pointer-events-none absolute right-3 top-2 z-20 flex items-center gap-1.5 rounded-lg border border-red-500/60 bg-red-950/95 px-3 py-1.5 font-mono text-[11px] font-semibold text-red-200 shadow-lg">
            <ShieldAlert className="h-3.5 w-3.5 text-red-400 shrink-0" />
            <span>{lockToast}</span>
          </div>
        )}
        <CodeMirror
          value={currentCode}
          height="100%"
          theme="none"
          extensions={extensions}
          onChange={(val) => {
            const prevLen = prevLenRef.current[activeFile] ?? val.length;
            const delta = val.length - prevLen;
            prevLenRef.current[activeFile] = val.length;
            if (!skipBurstRef.current && delta > 35) {
              onProctorAlert?.(
                'SUSPICIOUS_INJECTION',
                'high',
                `Sudden +${delta} char insertion in ${activeFile}`
              );
              showLockToast('Large instant edit flagged for mentor review.');
            }
            skipBurstRef.current = false;
            onChangeCode(activeFile, val);
          }}
          basicSetup={{
            lineNumbers: true,
            highlightActiveLineGutter: true,
            highlightActiveLine: true,
            foldGutter: false,
            autocompletion: true,
            bracketMatching: true,
          }}
          className="h-full"
        />
      </div>
    </div>
  );
}
