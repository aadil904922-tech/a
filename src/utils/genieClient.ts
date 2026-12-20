import { GoogleGenAI } from '@google/genai';
import type { GenieInputKey } from '../types/os';
import { buildWorldSetupEvent, canTriggerSteer } from './worldPrompt';

export interface ActiveGenieSession {
  sendKey: (action: 'key_down' | 'key_up', input: GenieInputKey) => Promise<void>;
  steerWorld: (text: string) => Promise<boolean>;
  stop: () => Promise<void>;
}

/**
 * Browser-side Genie 4 Live Interactions WebRTC client.
 * Uses strictly a server-minted ephemeral auth token (never the long-lived GEMINI_API_KEY).
 * Always calls `session.complete()` on stop/unmount so server-side generation stops billing.
 */
export async function connectGenieLiveWorld(params: {
  videoEl: HTMLVideoElement;
  interactionId: string;
  authToken: string;
  worldPrompt: string;
  onError: (message: string) => void;
  onEnded: () => void;
}): Promise<ActiveGenieSession> {
  const { videoEl, interactionId, authToken, worldPrompt, onError, onEnded } = params;

  const clientAi = new GoogleGenAI({
    apiKey: authToken,
    apiVersion: 'v1beta',
  });

  const session = await clientAi.interactions.connect(interactionId, {
    transport: 'webrtc',
  });

  if ('setVideoElement' in session.transport && typeof session.transport.setVideoElement === 'function') {
    session.transport.setVideoElement(videoEl);
  }

  let closed = false;

  const ended = (async () => {
    try {
      for await (const event of session.receive()) {
        if (event.event_type === 'error') {
          onError(event.error?.message ?? 'Genie 4 session encountered an error.');
        } else if (event.event_type === 'interaction.completed') {
          closed = true;
          onEnded();
        }
      }
    } catch (err) {
      if (!closed) {
        onError(err instanceof Error ? err.message : String(err));
      }
    }
  })();

  const setupEvent = buildWorldSetupEvent(worldPrompt);
  await session.send(setupEvent);

  const sendKey = async (action: 'key_down' | 'key_up', input: GenieInputKey) => {
    if (closed) return;
    await session.send({ event_type: 'user_action', action, input });
  };

  let lastSteerAt = 0;
  const steerWorld = async (text: string): Promise<boolean> => {
    const clean = text.trim();
    if (!clean || closed) return false;
    const now = Date.now();
    if (!canTriggerSteer(lastSteerAt, now)) return false;
    lastSteerAt = now;

    // Repeat impulse across planner steps per Genie 4 live steering protocol
    for (let i = 0; i < 10; i++) {
      if (closed) break;
      await session.send(clean);
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return true;
  };

  const stop = async () => {
    if (closed) return;
    closed = true;
    try {
      await session.complete();
      await ended;
    } catch {
      session.detach();
    }
  };

  return { sendKey, steerWorld, stop };
}
