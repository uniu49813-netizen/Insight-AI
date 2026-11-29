export type Role = 'user' | 'model';

export interface Message {
  id: string;
  role: Role;
  text: string;
  isTyping?: boolean;
  isError?: boolean;
  isGeneratingImage?: boolean;
  imagePrompt?: string;
  isAdultConfirmation?: boolean;
  pendingPromptText?: string;
  files?: Array<{ name: string; size: number; type: string; dataUrl?: string }>;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  pinned?: boolean;
}

export interface UserApiKeys {
  gemini?: string;
  groq?: string;
  deepseek?: string;
  kimi?: string;
}
