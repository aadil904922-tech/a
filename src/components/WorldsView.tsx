import { useEffect, useRef, useState } from 'react';
import { Play, Square, AlertCircle, Compass, Send, Check } from 'lucide-react';
import type { WorldPreset } from '../types/os';
import { WORLD_PRESETS } from '../data/presets';
import {
  GENIE_MAX_SESSION_SECONDS,
  GENIE_MAX_SETUP_BYTES,
  buildWorldSetupEvent,
  formatSessionClock,
  mapKeyboardEventToGenieKey,
} from '../utils/worldPrompt';
import { connectGenieLiveWorld, type ActiveGenieSession } from '../utils/genieClient';

interface WorldsViewProps {
  selectedWorldId: string;
  customPrompt: string;
  onSelectWorld: (preset: WorldPreset) => void;
  onChangePrompt: (prompt: string) => void;
}

type SessionState = 'idle' | 'connecting' | 'live' | 'error';

export function WorldsView({
  selectedWorldId,
  customPrompt,
  onSelectWorld,
  onChangePrompt,
}: WorldsViewProps) {
  const activePreset = WORLD_PRESETS.find((w) => w.id === selectedWorldId) ?? WORLD_PRESETS[0];
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sessionRef = useRef<ActiveGenieSession | null>(null);
  const activeKeysRef = useRef<Set<string>>(new Set());
  const connectAbortRef = useRef<AbortController | null>(null);

  const [sessionState, setSessionState] = useState<SessionState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(GENIE_MAX_SESSION_SECONDS);
  const [steerInput, setSteerInput] = useState('');
  const [steerFeedback, setSteerFeedback] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  const promptBytes = new TextEncoder().encode(
    JSON.stringify({ event_type: 'world_setup', world_prompt: { text: customPrompt } }),
  ).byteLength;

  // Cleanup active WebRTC Genie 4 session on unmount so billing stops explicitly
  useEffect(() => {
    return () => {
      connectAbortRef.current?.abort();
      if (sessionRef.current) {
        void sessionRef.current.stop();
        sessionRef.current = null;
      }
    };
  }, []);

  // Countdown clock when a Genie 4 session is live
  useEffect(() => {
    if (sessionState !== 'live') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void handleStopSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionState]);

  // Real-time WASD + Arrow key listeners while live (ignore typing in inputs)
  useEffect(() => {
    if (sessionState !== 'live') return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (event.repeat) return;

      const genieKey = mapKeyboardEventToGenieKey(event.code);
      if (genieKey && sessionRef.current) {
        event.preventDefault();
        activeKeysRef.current.add(event.code);
        void sessionRef.current.sendKey('key_down', genieKey);
        return;
      }

      // Bind E/Q/R to preset text steering impulses
      const keyChar = event.key.toUpperCase();
      const matchedSteer = activePreset.steerActions.find((s) => s.keyHint === keyChar);
      if (matchedSteer) {
        event.preventDefault();
        void handleSteer(matchedSteer.impulse, matchedSteer.label);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const genieKey = mapKeyboardEventToGenieKey(event.code);
      if (genieKey && sessionRef.current && activeKeysRef.current.has(event.code)) {
        activeKeysRef.current.delete(event.code);
        void sessionRef.current.sendKey('key_up', genieKey);
      }
    };

    const onBlur = () => {
      if (!sessionRef.current) return;
      for (const code of activeKeysRef.current) {
        const genieKey = mapKeyboardEventToGenieKey(code);
        if (genieKey) {
          void sessionRef.current.sendKey('key_up', genieKey);
        }
      }
      activeKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionState, activePreset]);

  async function handleStartSession() {
    setErrorMessage(null);
    setSteerFeedback(null);

    try {
      buildWorldSetupEvent(customPrompt);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid world prompt.');
      setSessionState('error');
      return;
    }

    const controller = new AbortController();
    connectAbortRef.current = controller;
    setSessionState('connecting');

    try {
      const response = await fetch('/api/genie/session', {
        method: 'POST',
        signal: controller.signal,
      });
      const data = (await response.json()) as {
        interactionId?: string;
        authToken?: string;
        error?: string;
      };

      if (!response.ok || !data.interactionId || !data.authToken) {
        setSessionState('error');
        setErrorMessage(
          data.error ??
            'Genie 4 live worlds require a paid billing-enabled API key in Settings > Secrets.',
        );
        return;
      }

      if (!videoRef.current) {
        setSessionState('error');
        setErrorMessage('Video viewport is unavailable.');
        return;
      }

      const active = await connectGenieLiveWorld({
        videoEl: videoRef.current,
        interactionId: data.interactionId,
        authToken: data.authToken,
        worldPrompt: customPrompt,
        onError: (msg) => {
          setErrorMessage(msg);
          setSessionState('error');
        },
        onEnded: () => {
          sessionRef.current = null;
          setSessionState('idle');
        },
      });

      sessionRef.current = active;
      setSecondsLeft(GENIE_MAX_SESSION_SECONDS);
      setSessionState('live');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setSessionState('idle');
        return;
      }
      setSessionState('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not connect to Genie 4 WebRTC session.',
      );
    } finally {
      if (connectAbortRef.current === controller) {
        connectAbortRef.current = null;
      }
    }
  }

  async function handleStopSession() {
    connectAbortRef.current?.abort();
    connectAbortRef.current = null;
    const current = sessionRef.current;
    sessionRef.current = null;
    activeKeysRef.current.clear();
    if (current) {
      await current.stop();
    }
    setSessionState('idle');
  }

  async function handleSteer(text: string, label?: string) {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (sessionState !== 'live' || !sessionRef.current) {
      onChangePrompt(`${customPrompt.trim()} ${trimmed}`.slice(0, 2000));
      setSteerFeedback(`Added "${label ?? trimmed.slice(0, 28)}" to world prompt`);
      window.setTimeout(() => setSteerFeedback(null), 2600);
      return;
    }

    const sent = await sessionRef.current.steerWorld(trimmed);
    if (sent) {
      setSteerFeedback(`Steering: ${label ?? trimmed.slice(0, 32)}`);
      setSteerInput('');
    } else {
      setSteerFeedback('Wait 2 seconds before sending the next impulse.');
    }
    window.setTimeout(() => setSteerFeedback(null), 2600);
  }

  return (
    <div className="space-y-8" data-state={sessionState}>
      {/* Dominant 16:9 Spatial World Viewport */}
      <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0F141D]">
        <div className="relative aspect-[16/9] w-full max-h-[62vh] bg-[#0B0F16]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted={false}
            data-testid="genie-video-viewport"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
              sessionState === 'live' ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          />

          {sessionState !== 'live' && (
            <>
              {!imgFailed[activePreset.id] ? (
                <img
                  src={activePreset.imageUrl}
                  alt={activePreset.title}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgFailed((prev) => ({ ...prev, [activePreset.id]: true }))
                  }
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#131C2B] to-[#0B111A] p-8 text-center">
                  <Compass className="mb-3 h-10 w-10 text-[#38BDF8]/70" />
                  <p className="font-display text-xl text-[#F1F5F9]">{activePreset.title}</p>
                  <p className="mt-1 text-sm text-[#94A3B8]">{activePreset.atmosphere}</p>
                </div>
              )}
            </>
          )}

          {/* Desktop contrast scrim and overlaid metadata */}
          <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-[#090C11]/92 via-[#090C11]/30 to-transparent md:block" />

          <div className="hidden md:flex md:items-end md:justify-between md:gap-4 md:p-8 md:absolute md:inset-x-0 md:bottom-0">
            <div className="max-w-2xl space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#CBD5E1]">
                <span>{activePreset.location}</span>
                <span aria-hidden="true">·</span>
                <span>First-person spatial world</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {sessionState === 'live'
                    ? `${formatSessionClock(secondsLeft)} left`
                    : '720p · 24 fps · 120s session'}
                </span>
              </div>
              <h1 className="font-display text-4xl font-semibold tracking-tight text-white">
                {activePreset.title}
              </h1>
              <p className="text-sm text-[#CBD5E1]">{activePreset.atmosphere}</p>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {sessionState === 'live' ? (
                <button
                  type="button"
                  onClick={handleStopSession}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#EF4444] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#DC2626]"
                >
                  <Square className="h-4 w-4 fill-current" />
                  End Session
                </button>
              ) : sessionState === 'connecting' ? (
                <button
                  type="button"
                  onClick={handleStopSession}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/25 bg-[#0F141D]/90 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E2A3C]"
                >
                  Cancel
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartSession}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#06111B] transition-colors hover:bg-[#7DD3FC]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Launch Live World
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Clean stacked mobile summary below image so nothing clips or covers the photo */}
        <div className="space-y-4 border-t border-white/8 p-5 md:hidden">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#94A3B8]">
              <span>{activePreset.location}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {sessionState === 'live'
                  ? `${formatSessionClock(secondsLeft)} left`
                  : '720p · 120s session'}
              </span>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
              {activePreset.title}
            </h1>
            <p className="text-sm text-[#CBD5E1]">{activePreset.atmosphere}</p>
          </div>
          {sessionState === 'live' ? (
            <button
              type="button"
              onClick={handleStopSession}
              className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#EF4444] px-5 py-2.5 text-sm font-medium text-white"
            >
              <Square className="h-4 w-4 fill-current" />
              End Session
            </button>
          ) : sessionState === 'connecting' ? (
            <button
              type="button"
              onClick={handleStopSession}
              className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-white/20 bg-[#161F2D] px-5 py-2.5 text-sm font-medium text-white"
            >
              Cancel connecting…
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStartSession}
              className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#06111B]"
            >
              <Play className="h-4 w-4 fill-current" />
              Launch Live World
            </button>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-3 border-t border-[#F59E0B]/30 bg-[#1A150B] px-6 py-4 text-sm text-[#FDE68A]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
            <div className="space-y-1">
              <p className="font-medium text-[#FEF3C7]">Live stream unavailable</p>
              <p className="text-[#FDE68A]/90">{errorMessage}</p>
            </div>
          </div>
        )}
      </section>

      {/* Prompt Composer + Steering Controls */}
      <section className="grid gap-8 lg:grid-cols-[1.45fr_1fr] lg:items-start">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="world-prompt-input" className="font-display text-base font-medium text-[#F1F5F9]">
              World description
            </label>
            <span className="font-mono text-xs tabular-nums text-[#94A3B8]">
              {promptBytes.toLocaleString()} / {GENIE_MAX_SETUP_BYTES.toLocaleString()} bytes
            </span>
          </div>
          <textarea
            id="world-prompt-input"
            value={customPrompt}
            onChange={(e) => onChangePrompt(e.target.value)}
            rows={5}
            placeholder="Describe a continuous first-person scene, natural lighting, and ambient physical contact sounds..."
            className="w-full rounded-xl border border-white/10 bg-[#101620] px-4 py-3 text-sm leading-relaxed text-[#F1F5F9] placeholder-[#64748B] transition-colors focus:border-[#38BDF8]/60"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSteer(steerInput);
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="world-steer-input" className="sr-only">
              Live steering impulse
            </label>
            <input
              id="world-steer-input"
              type="text"
              value={steerInput}
              onChange={(e) => setSteerInput(e.target.value)}
              placeholder={
                sessionState === 'live'
                  ? 'Steer the live world (e.g., Soft rain begins over the water)'
                  : 'Add an event or direction to append to this world prompt'
              }
              className="flex-1 rounded-lg border border-white/10 bg-[#101620] px-3.5 py-2 text-sm text-[#F1F5F9] placeholder-[#64748B] transition-colors focus:border-[#38BDF8]/60"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/12 bg-[#161F2D] px-4 py-2 text-sm font-medium text-[#E2E8F0] transition-colors hover:bg-[#1E2A3C]"
            >
              <Send className="h-3.5 w-3.5" />
              {sessionState === 'live' ? 'Steer' : 'Append'}
            </button>
          </form>
          {steerFeedback && (
            <p className="inline-flex items-center gap-1.5 text-xs text-[#7DD3FC]">
              <Check className="h-3.5 w-3.5" />
              {steerFeedback}
            </p>
          )}
        </div>

        <div className="space-y-4 border-t border-white/8 pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <h2 className="font-display text-base font-medium text-[#F1F5F9]">Movement & steering</h2>
          <p className="text-sm text-[#94A3B8]">
            Use <span className="font-mono text-[#E2E8F0]">W A S D</span> to walk and arrow keys to look when a live session is running. Press{' '}
            <span className="font-mono text-[#E2E8F0]">E</span>, <span className="font-mono text-[#E2E8F0]">Q</span>, or{' '}
            <span className="font-mono text-[#E2E8F0]">R</span> to nudge the scene.
          </p>
          <div className="space-y-2">
            {activePreset.steerActions.map((action) => (
              <button
                key={action.keyHint}
                type="button"
                onClick={() => void handleSteer(action.impulse, action.label)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-white/8 bg-[#101620] px-3.5 py-2.5 text-left text-sm text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/40 hover:bg-[#151E2C]"
              >
                <span className="truncate">{action.label}</span>
                <span className="shrink-0 font-mono text-xs text-[#94A3B8]">{action.keyHint}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Curated Spatial Worlds Gallery */}
      <section className="space-y-4 border-t border-white/8 pt-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-[#F1F5F9]">Saved environments</h2>
          <span className="text-xs text-[#94A3B8]">{WORLD_PRESETS.length} ready scenes</span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {WORLD_PRESETS.map((preset) => {
            const isSelected = preset.id === activePreset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  if (sessionState === 'live') return;
                  setErrorMessage(null);
                  onSelectWorld(preset);
                }}
                aria-pressed={isSelected}
                className={`group overflow-hidden rounded-xl border text-left transition-colors ${
                  isSelected
                    ? 'border-[#38BDF8] bg-[#131C2A]'
                    : 'border-white/8 bg-[#0F141D] hover:border-white/25'
                }`}
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#0B0F16]">
                  {!imgFailed[preset.id] ? (
                    <img
                      src={preset.imageUrl}
                      alt={preset.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed((prev) => ({ ...prev, [preset.id]: true }))}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#121A26]">
                      <Compass className="h-6 w-6 text-[#64748B]" />
                    </div>
                  )}
                </div>
                <div className="space-y-1 p-4">
                  <p className="font-display text-sm font-medium text-[#F1F5F9]">{preset.title}</p>
                  <p className="truncate text-xs text-[#94A3B8]">{preset.location}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
