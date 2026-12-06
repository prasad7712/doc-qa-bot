"use client";

import React, { useRef, useState } from "react";
import type { DocumentItem } from "../types";

interface DocumentSidebarProps {
  documents: DocumentItem[];
  isLoading: boolean;
  isUploading: boolean;
  uploadError: string | null;
  onUpload: (file: File) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onRefresh: () => Promise<void>;
}

const STATUS_STYLES: Record<
  DocumentItem["status"],
  { badge: string; dot: string; label: string }
> = {
  ready: {
    badge:
      "bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/20 dark:text-emerald-300",
    dot: "bg-emerald-500",
    label: "Ready",
  },
  processing: {
    badge:
      "bg-amber-500/10 text-amber-700 ring-1 ring-amber-500/20 dark:text-amber-300",
    dot: "bg-amber-500 animate-pulse",
    label: "Indexing",
  },
  failed: {
    badge:
      "bg-rose-500/10 text-rose-700 ring-1 ring-rose-500/20 dark:text-rose-300",
    dot: "bg-rose-500",
    label: "Failed",
  },
};

export function DocumentSidebar({
  documents,
  isLoading,
  isUploading,
  uploadError,
  onUpload,
  onDelete,
  onRefresh,
}: DocumentSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await onUpload(files[0]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <aside className="flex h-full flex-col border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:w-80 lg:shrink-0 lg:border-b-0 lg:border-r">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              DocQA
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Knowledge Base
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          title="Refresh documents"
          className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <svg
            className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="23 4 23 10 17 10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
        </button>
      </div>

      {/* Upload Dropzone */}
      <div className="p-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".md,.txt,.pdf"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <button
          type="button"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
            isDragging
              ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30"
              : "border-zinc-200 bg-zinc-50/70 hover:border-indigo-400 hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-indigo-500/60 dark:hover:bg-zinc-900"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            {isUploading ? (
              <svg
                className="h-4 w-4 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" className="opacity-25" />
                <path d="M12 2a10 10 0 0 1 10 10" />
              </svg>
            ) : (
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            )}
          </div>
          <div>
            <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
              {isUploading ? "Uploading document..." : "Click or drop a file to upload"}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              Supports .md, .txt, .pdf
            </p>
          </div>
        </button>

        {uploadError && (
          <p className="mt-2 rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
            {uploadError}
          </p>
        )}
      </div>

      {/* Document List */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Documents ({documents.length})
          </span>
        </div>

        {documents.length === 0 ? (
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4 text-center text-xs text-zinc-500 dark:border-zinc-800/80 dark:bg-zinc-900/30 dark:text-zinc-400">
            No documents uploaded yet. Upload a file above to start asking questions.
          </div>
        ) : (
          <ul className="space-y-2">
            {documents.map((doc) => {
              const style = STATUS_STYLES[doc.status] ?? STATUS_STYLES.processing;
              return (
                <li
                  key={doc.id}
                  className="group flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-white px-3 py-2.5 shadow-xs transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200"
                      title={doc.filename}
                    >
                      {doc.filename}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium ${style.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                        {style.label}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(doc.id)}
                    disabled={deletingId === doc.id}
                    title={`Delete ${doc.filename}`}
                    className="rounded-lg p-1.5 text-zinc-400 opacity-70 transition hover:bg-rose-500/10 hover:text-rose-600 group-hover:opacity-100 disabled:opacity-40 dark:hover:text-rose-400"
                  >
                    <svg
                      className="h-3.5 w-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      <path d="M10 11v6" />
                      <path d="M14 11v6" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
