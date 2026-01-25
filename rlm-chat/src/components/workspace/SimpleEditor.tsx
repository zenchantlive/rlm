'use client';

import { useState, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { useFile } from '@/hooks/useFile';
import { Loader2, Save } from 'lucide-react';

export function SimpleEditor({ initialPath }: { initialPath: string }) {
  const { loadFile, saveFile, isSaving, isLoading } = useFile();
  const [content, setContent] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (initialPath) {
      loadFile(initialPath)
        .then((text) => {
          setContent(text);
          setIsDirty(false);
        })
        .catch((err) => {
          console.error('Failed to load file:', err);
          setContent(`// Error loading ${initialPath}\n// ${err.message}`);
        });
    }
  }, [initialPath, loadFile]);

  const handleSave = async () => {
    try {
      await saveFile(initialPath, content);
      setIsDirty(false);
    } catch (err) {
      console.error('Save failed:', err);
      alert('Failed to save file');
    }
  };

  return (
    <div className="flex flex-col h-full border border-neutral-800 rounded-lg overflow-hidden bg-[#111]">
      <div className="flex items-center justify-between px-4 py-2 bg-neutral-900 border-b border-neutral-800">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-neutral-300 font-mono">
            {initialPath}
            {isDirty && <span className="ml-2 text-amber-500">*</span>}
          </span>
          {isLoading && <Loader2 className="w-3 h-3 animate-spin text-neutral-500" />}
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving || !isDirty || isLoading}
          className="flex items-center gap-2 px-3 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-800 disabled:text-neutral-500 rounded transition-colors"
        >
          {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
          Save
        </button>
      </div>
      <div className="flex-1 min-h-0">
        <Editor
          height="100%"
          defaultLanguage="typescript"
          theme="vs-dark"
          value={content}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            fontFamily: 'JetBrains Mono, monospace',
            scrollBeyondLastLine: false,
            automaticLayout: true,
            padding: { top: 16, bottom: 16 }
          }}
          onChange={(val) => {
            setContent(val || '');
            setIsDirty(true);
          }}
        />
      </div>
    </div>
  );
}
