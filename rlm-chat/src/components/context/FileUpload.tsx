import React, { useState, useCallback, useRef } from 'react';
import { extractFilesFromItems, filterAllowedFiles, ALLOWED_EXTENSIONS } from '@/lib/utils/folder-upload';

interface FileUploadProps {
    onBatchUpload: (files: Array<{ source: string, text: string }>, onProgress?: (completed: number, total: number) => void) => Promise<number>;
    isUploading: boolean;
    className?: string;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

interface UploadState {
    status: 'idle' | 'dragover' | 'processing' | 'uploading' | 'success' | 'error';
    progress: number;
    totalFiles?: number;
    currentFile?: number;
    error?: string;
    filename?: string;
}

export const FileUpload: React.FC<FileUploadProps> = ({
    onBatchUpload,
    isUploading,
    className = '',
}) => {
    const [state, setState] = useState<UploadState>({
        status: 'idle',
        progress: 0,
    });

    const fileInputRef = useRef<HTMLInputElement>(null);

    const readFile = async (file: File): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                resolve(e.target?.result as string);
            };
            reader.onerror = reject;
            reader.readAsText(file);
        });
    };

    const handleBatchProcess = useCallback(async (files: Array<{ file: File, path: string }>) => {
        if (files.length === 0) {
            setState({ status: 'error', progress: 0, error: 'No valid text/code files found' });
            return;
        }

        setState({
            status: 'uploading',
            progress: 0,
            totalFiles: files.length,
            currentFile: 0
        });

        const uploadPayload: Array<{ source: string, text: string }> = [];

        for (const { file, path } of files) {
            // Validate size
            if (file.size > MAX_FILE_SIZE) {
                console.warn(`Skipping ${path}: too large`);
                continue;
            }

            try {
                const text = await readFile(file);
                uploadPayload.push({ source: path, text });
            } catch (readErr) {
                console.warn(`Failed to read ${path}`, readErr);
            }
        }

        if (uploadPayload.length === 0) {
            setState({ status: 'error', progress: 0, error: 'No files could be read' });
            return;
        }

        try {
            // Use Client's batch upload handler
            await onBatchUpload(uploadPayload, (completed, total) => {
                setState(prev => ({
                    ...prev,
                    currentFile: completed,
                    totalFiles: total,
                    progress: (completed / total) * 100,
                    filename: `Uploading ${completed}/${total}...`
                }));
            });

            setState({ status: 'success', progress: 100, filename: `Uploaded ${uploadPayload.length} files` });
            setTimeout(() => {
                setState({ status: 'idle', progress: 0 });
            }, 3000);

        } catch {
            setState({ status: 'error', progress: 0, error: 'Batch upload failed' });
        }
    }, [onBatchUpload]);

    const handleDragEnter = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isUploading) {
            setState(prev => prev.status === 'uploading' ? prev : { ...prev, status: 'dragover' });
        }
    }, [isUploading]);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        // Simple drag leave detection (improvement: use counter if needed, but simple toggle sufficient for now or just rely on CSS hover)
        setState(prev => prev.status === 'dragover' ? { ...prev, status: 'idle' } : prev);
    }, []);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    }, []);

    const handleDrop = useCallback(async (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (isUploading) return;

        try {
            setState({ status: 'processing', progress: 0, filename: 'Scanning files...' });

            // Extract all files recursively
            const extracted = await extractFilesFromItems(e.dataTransfer.items);

            // Filter allowed files
            const validFiles = filterAllowedFiles(extracted);

            await handleBatchProcess(validFiles);

        } catch (err) {
            console.error('Drop processing failed:', err);
            setState({ status: 'error', progress: 0, error: 'Failed to process folder' });
        }
    }, [isUploading, handleBatchProcess]);

    const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            // For simple file selection (no folders in this input mode usually)
            // But we treat it as a batch of 1 or more
            const files: Array<{ file: File, path: string }> = [];
            for (let i = 0; i < e.target.files.length; i++) {
                const file = e.target.files[i];
                files.push({ file, path: file.name });
            }

            // No recursive needed for standard input, but we still filter
            // Manually filter here since we don't use extractFilesFromItems
            const validFiles = files.filter(f => {
                const ext = '.' + f.file.name.split('.').pop()?.toLowerCase();
                return ALLOWED_EXTENSIONS.has(ext) || ALLOWED_EXTENSIONS.has(f.file.name);
            });

            await handleBatchProcess(validFiles);
        }

        // Reset input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    }, [handleBatchProcess]);

    const handleClick = () => {
        fileInputRef.current?.click();
    };

    return (
        <div className={className}>
            <input
                ref={fileInputRef}
                type="file"
                multiple // Enable multiple file selection
                // accept={Array.from(ALLOWED_EXTENSIONS).join(',')} // Optional: browser filtering
                onChange={handleFileSelect}
                className="hidden"
                disabled={isUploading}
            />

            {/* Drop zone */}
            <div
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={handleClick}
                className={`
                    relative border-2 border-dashed rounded-lg p-6 text-center
                    transition-all duration-150 cursor-pointer
                    ${state.status === 'dragover'
                        ? 'border-teal-500 bg-teal-500/10'
                        : state.status === 'uploading' || state.status === 'processing'
                            ? 'border-amber-500 bg-amber-500/10'
                            : state.status === 'success'
                                ? 'border-emerald-500 bg-emerald-500/10'
                                : state.status === 'error'
                                    ? 'border-red-500 bg-red-500/10'
                                    : 'border-slate-700 hover:border-slate-600 hover:bg-slate-800/50'
                    }
                    ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}
                `}
            >
                {/* Icon */}
                <div className={`
                    w-12 h-12 mx-auto rounded-full flex items-center justify-center mb-3
                    ${state.status === 'dragover'
                        ? 'bg-teal-500/20 text-teal-400'
                        : state.status === 'success'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : state.status === 'error'
                                ? 'bg-red-500/20 text-red-400'
                                : state.status === 'uploading' || state.status === 'processing'
                                    ? 'bg-amber-500/20 text-amber-400'
                                    : 'bg-slate-800 text-slate-400'
                    }
                `}>
                    {state.status === 'idle' && (
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                    )}
                    {state.status === 'dragover' && (
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                    )}
                    {(state.status === 'uploading' || state.status === 'processing') && (
                        <svg className="w-6 h-6 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                    )}
                    {state.status === 'success' && (
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 13l4 4L19 7" />
                        </svg>
                    )}
                    {state.status === 'error' && (
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    )}
                </div>

                {/* Text */}
                <div className="space-y-1">
                    {state.status === 'idle' && (
                        <>
                            <p className="text-sm font-medium text-slate-300">
                                Drop files or folders here
                            </p>
                            <p className="text-xs text-slate-500">
                                Supports code & text files (recursive)
                            </p>
                        </>
                    )}
                    {state.status === 'dragover' && (
                        <p className="text-sm font-medium text-teal-400">
                            Drop to upload
                        </p>
                    )}
                    {state.status === 'processing' && (
                        <p className="text-sm font-medium text-amber-400">
                            Scanning folder structure...
                        </p>
                    )}
                    {state.status === 'uploading' && (
                        <div className="text-sm text-amber-400">
                            <p className="font-medium">Uploading: {state.currentFile} / {state.totalFiles}</p>
                            <p className="text-xs opacity-75 truncate max-w-[200px] mx-auto">{state.filename}</p>
                        </div>
                    )}
                    {state.status === 'success' && (
                        <p className="text-sm font-medium text-emerald-400">
                            {state.filename}
                        </p>
                    )}
                    {state.status === 'error' && (
                        <p className="text-sm font-medium text-red-400">
                            {state.error}
                        </p>
                    )}
                </div>

                {/* Progress bar */}
                {state.status === 'uploading' && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-800 rounded-b-lg overflow-hidden">
                        <div
                            className="h-full bg-amber-500 transition-all duration-300"
                            style={{ width: `${state.progress}%` }}
                        />
                    </div>
                )}
            </div>
        </div>
    );
};
