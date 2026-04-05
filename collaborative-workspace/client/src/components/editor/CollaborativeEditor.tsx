import { useRef, useEffect, useState } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
import { MonacoBinding } from 'y-monaco';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

interface Props {
  doc: Y.Doc;
  provider: WebsocketProvider;
  language: string;
  onCursorChange?: (pos: { x: number; y: number }) => void;
}

const LANGUAGE_MAP: Record<string, string> = {
  javascript: 'javascript',
  python: 'python',
  'c++': 'cpp',
  cpp: 'cpp',
  java: 'java',
  typescript: 'typescript',
  go: 'go',
  rust: 'rust',
  ruby: 'ruby',
  php: 'php',
};

export default function CollaborativeEditor({ doc, provider, language, onCursorChange }: Props) {
  const [selectedLanguage, setSelectedLanguage] = useState(language);
  const editorRef = useRef<any>(null);
  const bindingRef = useRef<MonacoBinding | null>(null);

  const handleEditorDidMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;

    // Get or create the Y.js text type for code
    const yText = doc.getText('code');

    // Create Monaco binding with Y.js
    const binding = new MonacoBinding(
      yText,
      editor.getModel()!,
      new Set([editor]),
      provider.awareness
    );

    bindingRef.current = binding;

    // Track cursor position
    editor.onDidChangeCursorPosition((e) => {
      const position = e.position;
      if (onCursorChange) {
        onCursorChange({ x: position.column, y: position.lineNumber });
      }
    });

    // Focus editor
    editor.focus();
  };

  useEffect(() => {
    return () => {
      if (bindingRef.current) {
        bindingRef.current.destroy();
      }
    };
  }, []);

  return (
    <div className="h-full flex flex-col bg-surface-950">
      {/* Language Selector */}
      <div className="h-10 flex items-center justify-between px-4 bg-surface-900/80 border-b border-surface-700/50 shrink-0">
        <div className="flex items-center gap-2">
          <select
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            className="text-xs bg-surface-800 border border-surface-600/50 rounded-md px-2 py-1 text-surface-200 focus:outline-none focus:border-brand-500/50"
          >
            {Object.keys(LANGUAGE_MAP).map((lang) => (
              <option key={lang} value={lang}>
                {lang.charAt(0).toUpperCase() + lang.slice(1)}
              </option>
            ))}
          </select>
          <span className="text-[10px] text-surface-500 uppercase tracking-wider">Collaborative</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse-soft" />
          <span className="text-[10px] text-surface-500">Live</span>
        </div>
      </div>

      {/* Monaco Editor */}
      <div className="flex-1">
        <Editor
          height="100%"
          language={LANGUAGE_MAP[selectedLanguage] || 'javascript'}
          theme="vs-dark"
          onMount={handleEditorDidMount}
          options={{
            fontSize: 14,
            fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
            fontLigatures: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            wordWrap: 'on',
            lineNumbers: 'on',
            glyphMargin: false,
            folding: true,
            lineDecorationsWidth: 0,
            lineNumbersMinChars: 3,
            renderLineHighlight: 'gutter',
            scrollbar: {
              verticalScrollbarSize: 6,
              horizontalScrollbarSize: 6,
            },
            padding: { top: 12 },
            cursorBlinking: 'smooth',
            cursorSmoothCaretAnimation: 'on',
            smoothScrolling: true,
          }}
          loading={
            <div className="h-full flex items-center justify-center bg-surface-950">
              <div className="w-8 h-8 border-3 border-brand-500/30 border-t-brand-500 rounded-full animate-spin" />
            </div>
          }
        />
      </div>
    </div>
  );
}
