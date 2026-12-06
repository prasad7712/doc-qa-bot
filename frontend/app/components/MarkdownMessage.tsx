"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[0.85em] text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={key++} className="font-semibold text-zinc-950 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export function MarkdownMessage({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push(
        <div
          key={key++}
          className="my-2 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950 text-zinc-100 dark:border-zinc-800"
        >
          {lang && (
            <div className="border-b border-zinc-800 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              {lang}
            </div>
          )}
          <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Blank line
    if (line.trim() === "") {
      i++;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const sizeClass =
        level === 1
          ? "text-base font-bold mt-3 mb-1"
          : level === 2
          ? "text-[15px] font-semibold mt-3 mb-1"
          : "text-sm font-semibold mt-2 mb-0.5";
      blocks.push(
        <div key={key++} className={sizeClass}>
          {renderInline(text)}
        </div>
      );
      i++;
      continue;
    }

    // Bullet list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: { indent: boolean; text: string }[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const m = lines[i].match(/^(\s*)[-*]\s+(.+)$/);
        if (m) {
          items.push({ indent: m[1].length >= 2, text: m[2] });
        }
        i++;
      }
      blocks.push(
        <ul key={key++} className="my-1.5 space-y-1 pl-4 list-disc">
          {items.map((item, idx) => (
            <li
              key={idx}
              className={item.indent ? "ml-4 text-zinc-700 dark:text-zinc-300" : ""}
            >
              {renderInline(item.text)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: { text: string; subItems: string[] }[] = [];
      while (i < lines.length) {
        const numMatch = lines[i].match(/^\s*\d+\.\s+(.+)$/);
        if (numMatch) {
          items.push({ text: numMatch[1], subItems: [] });
          i++;
          // Collect nested bullets directly under this numbered item
          while (i < lines.length && /^\s+[-*]\s+/.test(lines[i])) {
            const sub = lines[i].match(/^\s+[-*]\s+(.+)$/);
            if (sub) {
              items[items.length - 1].subItems.push(sub[1]);
            }
            i++;
          }
        } else {
          break;
        }
      }
      blocks.push(
        <ol key={key++} className="my-1.5 space-y-1.5 pl-5 list-decimal">
          {items.map((item, idx) => (
            <li key={idx}>
              <span>{renderInline(item.text)}</span>
              {item.subItems.length > 0 && (
                <ul className="mt-1 space-y-1 pl-4 list-disc text-zinc-700 dark:text-zinc-300">
                  {item.subItems.map((sub, sIdx) => (
                    <li key={sIdx}>{renderInline(sub)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (collect consecutive regular lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !/^#{1,4}\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push(
      <p key={key++} className="my-1.5 leading-relaxed">
        {renderInline(paraLines.join(" "))}
      </p>
    );
  }

  return <div className="text-sm leading-relaxed break-words">{blocks}</div>;
}
