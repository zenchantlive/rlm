'use client';

import { useState } from 'react';
import { RefreshCw, ExternalLink } from 'lucide-react';

export function PreviewPanel({ 
  projectId,
  entryFile = 'index.html' 
}: { 
  projectId: string | null;
  entryFile?: string 
}) {
  const [key, setKey] = useState(0); // Force refresh
  const url = projectId ? `/api/sandbox/${entryFile}?projectId=${projectId}` : '';

  if (!projectId) {
    return (
      <div className="flex flex-col h-full bg-slate-900 border-l border-neutral-800 items-center justify-center text-slate-500 font-mono text-xs">
        Select a project to enable preview
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white border-l border-neutral-800">
      <div className="flex items-center justify-between p-2 bg-neutral-100 border-b border-neutral-200">
        <span className="text-xs font-bold text-neutral-500 uppercase tracking-widest font-mono">
          Preview
        </span>
        <div className="flex gap-2">
          <button 
            onClick={() => setKey(k => k + 1)} 
            className="text-neutral-500 hover:text-black transition-colors"
            title="Refresh Preview"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <a 
            href={url} 
            target="_blank" 
            rel="noreferrer" 
            className="text-neutral-500 hover:text-black transition-colors"
            title="Open in New Tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
      <iframe 
        key={key}
        src={url} 
        className="flex-1 w-full h-full border-none bg-white"
        sandbox="allow-scripts" 
        title="Workspace Preview"
      />
    </div>
  );
}