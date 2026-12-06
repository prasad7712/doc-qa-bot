import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocQA — Document Q&A Assistant",
  description: "Upload documents and ask questions powered by RAG and Gemini.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="h-full bg-background text-foreground font-sans">{children}</body>
    </html>
  );
}
