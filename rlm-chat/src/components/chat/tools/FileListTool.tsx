'use client';

import React from 'react';
import { FileIcon, FolderIcon } from 'lucide-react';

interface FileListToolProps {
  result?: {
    files?: string[];
    error?: string;
  };
}

export function FileListTool({ result }: FileListToolProps) {
  if (!result) {
    return (
      <div className="flex items-center gap-2 p-3 bg-neutral-900/50 border border-neutral-800 rounded-lg animate-pulse">
        <div className="w-4 h-4 rounded-full bg-blue-500/20" />
        <span className="text-xs text-neutral-500 font-mono">Listing files...</span>
      </div>
    );
  }

  if (result.error) {
    return (
      <div className="p-3 bg-red-950/20 border border-red-900/50 rounded-lg">
        <div className="text-xs text-red-400 font-mono">Error: {result.error}</div>
      </div>
    );
  }

  const files = result.files || [];

  return (
    <div className="my-2 bg-[#111] border border-neutral-800 rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-1.5 bg-neutral-900 border-b border-neutral-800">
        <FileIcon className="w-3.5 h-3.5 text-neutral-500" />
        <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest font-mono">
          File System Snapshot
        </span>
      </div>
      <div className="p-3">
        {files.length === 0 ? (
          <div className="text-xs text-neutral-600 italic">Empty directory</div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {files.map((file) => (
              <div 
                key={file} 
                className="flex items-center gap-2 px-2 py-1.5 bg-neutral-800/50 hover:bg-neutral-800 rounded border border-neutral-800/50 transition-colors group"
              >
                {file.includes('.') ? (
                  <FileIcon className="w-3 h-3 text-blue-400/70 group-hover:text-blue-400" />
                ) : (
                  <FolderIcon className="w-3 h-3 text-amber-400/70 group-hover:text-amber-400" />
                )}
                <span className="text-[11px] text-neutral-300 truncate font-mono">
                  {file}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="px-3 py-1 bg-neutral-900/50 text-[9px] text-neutral-600 font-mono text-right">
        {files.length} items found
      </div>
    </div>
  );
}
