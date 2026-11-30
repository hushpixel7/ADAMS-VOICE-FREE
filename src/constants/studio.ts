import type { AdamStyleOption } from "../types.ts";

export const ADAM_AVATAR_PATH = "/src/assets/images/adam_voice_avatar_1796028986367.jpg";

export const ADAM_STYLES: AdamStyleOption[] = [
  {
    id: "narrator",
    label: "Narrator",
    summary: "Deep, resonant documentary & audiobook delivery",
    styleInstruction: "Classic deep baritone narration",
  },
  {
    id: "conversational",
    label: "Conversational",
    summary: "Natural, warm podcast and host rhythm",
    styleInstruction: "Approachable studio host",
  },
  {
    id: "dramatic",
    label: "Dramatic",
    summary: "Cinematic weight with deliberate pacing",
    styleInstruction: "Measured cinematic intensity",
  },
  {
    id: "calm",
    label: "Calm",
    summary: "Soft, steady close-mic reassurance",
    styleInstruction: "Soothing, unhurried tone",
  },
];

export interface ExpressiveTagItem {
  tag: string;
  label: string;
  description: string;
}

export const EXPRESSIVE_TAGS: ExpressiveTagItem[] = [
  { tag: "<breath>", label: "Breath", description: "Natural inhale pause" },
  { tag: "[pause]", label: "Pause", description: "Measured beat of silence" },
  { tag: "[warm]", label: "Warm", description: "Friendly, inviting tone" },
  { tag: "[serious]", label: "Serious", description: "Grounded, earnest delivery" },
  { tag: "[dramatic]", label: "Dramatic", description: "Cinematic emphasis" },
  { tag: "[whisper]", label: "Whisper", description: "Quiet, intimate drop" },
  { tag: "[excited]", label: "Excited", description: "Upbeat vocal energy" },
  { tag: "<laugh>", label: "Laugh", description: "Light natural chuckle" },
  { tag: "<gasp>", label: "Gasp", description: "Sudden breath of surprise" },
];

export interface SampleScript {
  id: string;
  title: string;
  styleId: AdamStyleOption["id"];
  text: string;
}

export const SAMPLE_SCRIPTS: SampleScript[] = [
  {
    id: "documentary",
    title: "Documentary Intro",
    styleId: "narrator",
    text: "Every great city hides two worlds. Above ground, steel and glass catch the morning light. [pause] Below the pavement, miles of forgotten stone still remember who built them.",
  },
  {
    id: "podcast",
    title: "Podcast Opener",
    styleId: "conversational",
    text: "Welcome back to the show. <breath> Today we are unpacking something I have been waiting months to share with you, and honestly, it surprised even me.",
  },
  {
    id: "cinema",
    title: "Thriller Teaser",
    styleId: "dramatic",
    text: "When the signal finally went quiet at midnight, nobody in the control room moved. [pause] Then the second screen flickered back to life.",
  },
];
