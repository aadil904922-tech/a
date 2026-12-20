import type { GenieInputKey } from '../types/os';

export const GENIE_MAX_SESSION_SECONDS = 120;
export const GENIE_MAX_SETUP_BYTES = 60_000;
export const GENIE_STEER_COOLDOWN_MS = 2_000;

export interface GenieWorldSetupEvent {
  event_type: 'world_setup';
  world_prompt: { text: string };
}

const KEY_CODE_TO_GENIE: Record<string, GenieInputKey> = {
  KeyW: 'key_w',
  KeyA: 'key_a',
  KeyS: 'key_s',
  KeyD: 'key_d',
  ArrowUp: 'arrow_up',
  ArrowDown: 'arrow_down',
  ArrowLeft: 'arrow_left',
  ArrowRight: 'arrow_right',
};

export function mapKeyboardEventToGenieKey(code: string): GenieInputKey | null {
  return KEY_CODE_TO_GENIE[code] ?? null;
}

export function buildWorldSetupEvent(rawPrompt: string): GenieWorldSetupEvent {
  const trimmed = rawPrompt.trim();
  if (!trimmed) {
    throw new Error('Describe the world you want to step into before launching.');
  }

  // Strictly omit any `type` field inside `world_prompt` per Genie 4 protobuf JSON schema.
  const payload: GenieWorldSetupEvent = {
    event_type: 'world_setup',
    world_prompt: { text: trimmed },
  };

  const bytes = new TextEncoder().encode(JSON.stringify(payload)).byteLength;
  if (bytes > GENIE_MAX_SETUP_BYTES) {
    throw new Error('World prompt exceeds the 60 KB WebRTC setup limit. Shorten the description.');
  }

  return payload;
}

export function canTriggerSteer(lastSteerAtMs: number, nowMs: number): boolean {
  if (lastSteerAtMs <= 0) return true;
  return nowMs - lastSteerAtMs >= GENIE_STEER_COOLDOWN_MS;
}

export function formatSessionClock(remainingSeconds: number): string {
  const clamped = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
