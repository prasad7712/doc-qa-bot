"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ChatPanel } from "./components/ChatPanel";
import { DocumentSidebar } from "./components/DocumentSidebar";
import type { ChatMessage, DocumentItem } from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function Home() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isAsking, setIsAsking] = useState(false);

  const fetchDocuments = useCallback(async () => {
    setIsLoadingDocs(true);
    try {
      const res = await fetch(`${API_BASE}/documents`);
      if (!res.ok) throw new Error("Failed to load documents");
      const data: DocumentItem[] = await res.json();
      setDocuments(data);
    } catch (err) {
      console.error("Failed to fetch documents:", err);
    } finally {
      setIsLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // Poll while any document is still indexing in the background
  const hasProcessing = useMemo(
    () => documents.some((d) => d.status === "processing"),
    [documents]
  );

  useEffect(() => {
    if (!hasProcessing) return;
    const timer = setInterval(fetchDocuments, 2000);
    return () => clearInterval(timer);
  }, [hasProcessing, fetchDocuments]);

  const handleUpload = async (file: File) => {
    setUploadError(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${API_BASE}/upload`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.detail || `Upload failed (${res.status})`);
      }

      await fetchDocuments();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`${API_BASE}/documents/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDocuments((prev) => prev.filter((d) => d.id !== id));
      }
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const askBackend = async (question: string, historySource: ChatMessage[]) => {
    setIsAsking(true);
    try {
      const chatHistory = historySource
        .filter((m) => !m.isError)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch(`${API_BASE}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          chat_history: chatHistory,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.detail || `Request failed (${res.status})`);
      }

      const data: { answer: string; sources: string[] } = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-assistant`,
          role: "assistant",
          content: data.answer,
          sources: data.sources,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-error`,
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Could not reach the backend server.",
          isError: true,
        },
      ]);
    } finally {
      setIsAsking(false);
    }
  };

  const handleSend = async (question: string) => {
    const userMsg: ChatMessage = {
      id: `${Date.now()}-user`,
      role: "user",
      content: question,
    };
    const priorMessages = messages;
    setMessages((prev) => [...prev, userMsg]);
    await askBackend(question, priorMessages);
  };

  const handleRetryLast = async () => {
    const lastUserIndex = [...messages]
      .reverse()
      .findIndex((m) => m.role === "user");
    if (lastUserIndex === -1) return;

    const actualIndex = messages.length - 1 - lastUserIndex;
    const lastQuestion = messages[actualIndex].content;
    const trimmed = messages.slice(0, actualIndex + 1);
    setMessages(trimmed);
    await askBackend(lastQuestion, messages.slice(0, actualIndex));
  };

  const readyDocCount = useMemo(
    () => documents.filter((d) => d.status === "ready").length,
    [documents]
  );

  return (
    <main className="flex h-dvh flex-col overflow-hidden lg:flex-row">
      <DocumentSidebar
        documents={documents}
        isLoading={isLoadingDocs}
        isUploading={isUploading}
        uploadError={uploadError}
        onUpload={handleUpload}
        onDelete={handleDelete}
        onRefresh={fetchDocuments}
      />
      <ChatPanel
        messages={messages}
        isAsking={isAsking}
        readyDocCount={readyDocCount}
        onSend={handleSend}
        onClear={() => setMessages([])}
        onRetryLast={handleRetryLast}
      />
    </main>
  );
}
