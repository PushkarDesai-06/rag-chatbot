"use client";

import { useRef, useState } from "react";

interface Props {
  onUpload: (documentId: string, filename: string, chunkCount: number) => void;
  isUploading: boolean;
  setIsUploading: (v: boolean) => void;
}

export default function FileUpload({
  onUpload,
  isUploading,
  setIsUploading,
}: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setError(null);
    setIsUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Upload failed.");
        return;
      }

      onUpload(data.documentId, data.filename, data.chunkCount);
    } catch {
      setError("Network error. Please try again.");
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
    e.target.value = "";
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={isUploading}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={[
          "w-full rounded-2xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer",
          isDragging
            ? "border-emerald-400 bg-emerald-900/30"
            : "border-emerald-500/30 bg-emerald-950/30 hover:border-emerald-400/60 hover:bg-emerald-900/30",
          isUploading ? "opacity-60 cursor-not-allowed" : "",
        ].join(" ")}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,.csv"
          className="hidden"
          onChange={onInputChange}
        />
        <div className="flex flex-col items-center gap-2 pointer-events-none">
          <svg
            className="w-10 h-10 text-emerald-200/70"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 16v-8m0 0-3 3m3-3 3 3M6 20h12a2 2 0 002-2V8l-6-6H6a2 2 0 00-2 2v14a2 2 0 002 2z"
            />
          </svg>
          {isUploading ? (
            <span className="text-sm text-emerald-200/70">
              Processing document...
            </span>
          ) : (
            <>
              <span className="text-sm font-medium text-emerald-100">
                Drop a file here, or click to browse
              </span>
              <span className="text-xs text-emerald-200/60">
                PDF, TXT, CSV supported
              </span>
            </>
          )}
        </div>
      </button>

      {error && (
        <p className="text-sm text-rose-200 bg-rose-900/40 rounded-lg px-3 py-2 border border-rose-500/20">
          {error}
        </p>
      )}
    </div>
  );
}
