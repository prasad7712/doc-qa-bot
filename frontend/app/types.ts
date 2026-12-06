export type DocumentStatus = "processing" | "ready" | "failed";

export interface DocumentItem {
  id: number;
  filename: string;
  status: DocumentStatus;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: string[];
  isError?: boolean;
}
