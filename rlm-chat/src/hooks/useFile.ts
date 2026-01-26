import { useState, useCallback } from 'react';

export function useFile() {
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const loadFile = useCallback(async (path: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/files?path=${encodeURIComponent(path)}`);
      if (!res.ok) {
        throw new Error('Failed to load file');
      }
      const data = await res.json();
      return data.content as string;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const saveFile = useCallback(async (path: string, content: string, sessionId?: string | null) => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, content, sessionId }),
      });
      
      if (!res.ok) {
        throw new Error('Failed to save file');
      }
      
      return true;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const listFiles = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/files?action=list');
      if (!res.ok) throw new Error('Failed to list files');
      const data = await res.json();
      return data.files as string[];
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { loadFile, saveFile, listFiles, isSaving, isLoading };
}
