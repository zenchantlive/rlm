'use client';

import { useState, useEffect } from 'react';
import { useFile } from '@/hooks/useFile';
import { FileIcon, FolderIcon, RefreshCw, ChevronRight, ChevronDown } from 'lucide-react';

interface FileTreeProps {
  onSelect: (path: string) => void;
  selectedPath?: string | null;
}

export function FileTree({ onSelect, selectedPath }: FileTreeProps) {
  const { listFiles, isLoading } = useFile();
  const [files, setFiles] = useState<string[]>([]);

  const refresh = () => {
    listFiles().then(setFiles).catch(console.error);
  };

  useEffect(() => {
    refresh();
  }, [listFiles]);

  // Simple flat list for now, we can make it a tree structure later if needed
  // Or purely visual grouping
  return (
    <div className="flex flex-col h-full bg-[#111] border-r border-neutral-800">
      <div className="flex items-center justify-between p-3 border-b border-neutral-800 bg-neutral-900">
        <span className="text-xs font-bold text-neutral-400 uppercase tracking-widest font-mono">
          Explorer
        </span>
        <button 
          onClick={refresh} 
          disabled={isLoading}
          className="text-neutral-500 hover:text-neutral-300 transition-colors"
          title="Refresh"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto p-2">
        {files.length === 0 && !isLoading && (
          <div className="text-xs text-neutral-600 text-center py-4">No files found</div>
        )}
        
        <div className="space-y-0.5">
          {files.map((file) => {
            const isSelected = selectedPath === file;
            return (
              <div
                key={file}
                onClick={() => onSelect(file)}
                className={`
                  flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer
                  text-[13px] font-mono transition-colors
                  ${isSelected 
                    ? 'bg-blue-900/30 text-blue-300' 
                    : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
                  }
                `}
              >
                <FileIcon className={`w-3.5 h-3.5 ${isSelected ? 'text-blue-400' : 'text-neutral-600'}`} />
                <span className="truncate">{file}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
