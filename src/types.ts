export const MAX_SCRIPT_WORDS = 10000;

export type AdamStyleId = "narrator" | "conversational" | "dramatic" | "calm";

export interface AdamStyleOption {
  id: AdamStyleId;
  label: string;
  summary: string;
  styleInstruction: string;
}

export interface AutoTagResponse {
  taggedText: string;
  tagsApplied: string[];
}

export interface GenerateTtsProgress {
  stage: "auto-tagging" | "synthesizing";
  completed: number;
  total: number;
}

export interface GeneratedTake {
  id: string;
  text: string;
  styleId: AdamStyleId;
  styleLabel: string;
  tags: string[];
  audioUrl: string;
  durationSeconds: number;
  wordCount: number;
  createdAt: number;
  waveform: number[];
}
