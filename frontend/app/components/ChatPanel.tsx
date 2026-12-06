"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "../types";
import { MarkdownMessage } from "./MarkdownMessage";

interface ChatPanelProps {
  messages: ChatMessage[];
  isAsking: boolean;
  readyDocCount: number;
  onSend: (question: string) => Promise<void>;
  onClear: () => void;
  onRetryLast: () => Promise<void>;
}

const STARTER_PROMPTS = [
  "Summarize the uploaded document",
  "What are the implementation steps or phases?",
  "What database or schema changes are required?",
];

export function ChatPanel({
  messages,
  isAsking,
  readyDocCount,
  onSend,
  onClear,
  onRetryLast,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isAsking]);

  const submitQuestion = async () => {
    const trimmed = input.trim();
    if (!trimmed || isAsking) return;
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    await onSend(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitQuestion();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
  };

  const copyAnswer = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <section className="flex min-w-0 flex-1 flex-col bg-slate-50/70 dark:bg-zinc-950">
      {/* Top Bar */}
      <header className="flex items-center justify-between border-b border-zinc-200 bg-white/80 px-6 py-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Ask your documents
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {readyDocCount === 0
              ? "Upload a document to enable Q&A"
              : `${readyDocCount} ${readyDocCount === 1 ? "document" : "documents"} ready`}
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            disabled={isAsking}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            New chat
          </button>
        )}
      </header>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-5">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Ask anything about your files
              </h3>
              <p className="mt-1 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                Answers are grounded in your uploaded Markdown, text, or PDF documents with source citations.
              </p>

              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={readyDocCount === 0 || isAsking}
                    onClick={() => onSend(prompt)}
                    className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 shadow-xs transition hover:border-indigo-300 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-indigo-500/50 dark:hover:text-indigo-400"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {msg.role === "user" ? (
                  <div className="max-w-[82%] rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm">
                    {msg.content}
                  </div>
                ) : (
                  <div
                    className={`w-full max-w-[92%] rounded-2xl rounded-bl-md border px-4 py-3.5 shadow-xs ${
                      msg.isError
                        ? "border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                        : "border-zinc-200/80 bg-white text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-100"
                    }`}
                  >
                    <MarkdownMessage content={msg.content} />

                    {msg.isError && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={onRetryLast}
                          disabled={isAsking}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-rose-700 disabled:opacity-50"
                        >
                          Retry
                        </button>
                      </div>
                    )}

                    {!msg.isError && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {msg.sources && msg.sources.length > 0 ? (
                            msg.sources.map((src) => (
                              <span
                                key={src}
                                className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                              >
                                {src}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-zinc-400">No source matched</span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => copyAnswer(msg.id, msg.content)}
                          className="text-[11px] font-medium text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
                        >
                          {copiedId === msg.id ? "Copied" : "Copy"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {isAsking && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-zinc-200/80 bg-white px-4 py-3 text-xs text-zinc-500 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-400">
                <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.2s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.1s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500" />
                <span className="ml-1">Searching documents &amp; generating answer...</span>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-zinc-200 bg-white px-4 py-3.5 sm:px-6 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex max-w-3xl items-end gap-2.5 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-2 transition focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/15 dark:border-zinc-800 dark:bg-zinc-900/70 dark:focus-within:bg-zinc-900">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={
              readyDocCount === 0
                ? "Upload a document on the left first..."
                : "Ask a question about your documents... (Enter to send)"
            }
            disabled={isAsking}
            className="max-h-40 flex-1 resize-none bg-transparent px-2.5 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none disabled:opacity-60 dark:text-zinc-100 dark:placeholder-zinc-500"
          />
          <button
            type="button"
            onClick={submitQuestion}
            disabled={!input.trim() || isAsking}
            aria-label="Send question"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-zinc-300 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}
