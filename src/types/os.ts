export type WorkspaceView = 'worlds' | 'dreams' | 'mind' | 'vault' | 'pantry';

export type GenieInputKey =
  | 'key_w'
  | 'key_a'
  | 'key_s'
  | 'key_d'
  | 'arrow_up'
  | 'arrow_down'
  | 'arrow_left'
  | 'arrow_right';

export interface WorldPreset {
  id: string;
  title: string;
  location: string;
  atmosphere: string;
  imageUrl: string;
  prompt: string;
  steerActions: Array<{
    keyHint: string;
    label: string;
    impulse: string;
  }>;
}

export interface DreamEntry {
  id: string;
  title: string;
  dateISO: string;
  mood: string;
  themes: string[];
  notes: string;
  reflection: string;
  worldPrompt: string;
  sleepHours: number;
  vividness: number; // 1-5 user-reported
  imageUrl?: string;
}

export interface VaultEntry {
  id: string;
  label: string;
  kind: 'memory' | 'capsule';
  createdAtISO: string;
  unlockDateISO: string;
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
}

export interface CompanionMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestampISO: string;
}

export interface LifePathOption {
  title: string;
  horizon: string;
  dailyReality: string;
  upside: string;
  tradeoff: string;
  firstStep: string;
}

export interface LifeSimulationResult {
  dilemma: string;
  summary: string;
  paths: LifePathOption[];
  createdAtISO: string;
}

export interface RecipeResult {
  title: string;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  summary: string;
  ingredients: string[];
  steps: string[];
  swapTip: string;
}

export interface FocusTask {
  id: string;
  title: string;
  reason: string;
  priority: 'high' | 'medium' | 'low';
  minutes: number;
  completed: boolean;
}
