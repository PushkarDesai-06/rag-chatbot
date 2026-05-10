'use client';

import { useRef, useState } from 'react';

interface Props {
  onUpload: (documentId: string, filename: string, chunkCount: number) => void;
  isUploading: boolean;
  setIsUploading: (v: boolean) => void;
}

export default function FileUpload({ onUpload, isUploading, setIsUploading }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setError(null);
    setIsUploading(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? 'Upload failed.');
        return;
      }

      onUpload(data.documentId, data.filename, data.chunkCount);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setIsUploading(false);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={isUploading}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={[
          'w-full rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer',
          isDragging
            ? 'border-indigo-400 bg-indigo-950/40'
            : 'border-zinc-700 bg-zinc-900 hover:border-zinc-500 hover:bg-zinc-800',
          isUploading ? 'opacity-60 cursor-not-allowed' : '',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,.csv"
          className="hidden"
          onChange={onInputChange}
        />
        <div className="flex flex-col items-center gap-2 pointer-events-none">
          <svg className="w-10 h-10 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M12 16v-8m0 0-3 3m3-3 3 3M6 20h12a2 2 0 002-2V8l-6-6H6a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          {isUploading ? (
            <span className="text-sm text-zinc-400">Processing document…</span>
          ) : (
            <>
              <span className="text-sm font-medium text-zinc-300">
                Drop a file here, or click to browse
              </span>
              <span className="text-xs text-zinc-500">PDF, TXT, CSV supported</span>
            </>
          )}
        </div>
      </button>

      {error && (
        <p className="text-sm text-red-400 bg-red-950/40 rounded-lg px-3 py-2">{error}</p>
      )}
    </div>
  );
}
