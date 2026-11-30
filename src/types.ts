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

export interface GenerateTtsResponse {
  audioBase64: string;
  mimeType: string;
  appliedText: string;
  detectedTags: string[];
}

export interface GeneratedTake {
  id: string;
  text: string;
  styleId: AdamStyleId;
  styleLabel: string;
  tags: string[];
  audioUrl: string;
  durationSeconds: number;
  createdAt: number;
  waveform: number[];
}
