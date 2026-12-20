import { useEffect, useRef, useState } from 'react';
import { Trash2, ArrowUpRight, AlertCircle, Plus, Wand2 } from 'lucide-react';
import type { DreamEntry } from '../types/os';
import { computeDreamWaveLayers } from '../utils/osState';
import { DREAM_HERO_IMAGE } from '../data/presets';

interface DreamsViewProps {
  dreams: DreamEntry[];
  onAddDream: (entry: DreamEntry) => void;
  onDeleteDream: (id: string) => void;
  onOpenWorldFromDream: (worldPrompt: string) => void;
}

function DreamWaveCanvas({
  seedText,
  vividness,
  sleepHours,
}: {
  seedText: string;
  vividness: number;
  sleepHours: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const layers = computeDreamWaveLayers(seedText, vividness, sleepHours);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let tick = 0;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(300, Math.floor(rect.width));
      const height = Math.max(180, Math.floor(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#0C121C');
      bg.addColorStop(1, '#101A28');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      layers.forEach((layer, idx) => {
        ctx.beginPath();
        const centerY = height * (0.42 + (idx / Math.max(1, layers.length)) * 0.24);
        for (let x = 0; x <= width; x += 6) {
          const normX = x / width;
          const envelope = Math.sin(normX * Math.PI);
          const y =
            centerY +
            Math.sin(normX * Math.PI * 2 * layer.frequency + layer.phase + tick * 0.015 * (idx * 0.2 + 0.6)) *
              layer.amplitude *
              envelope;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `hsla(${layer.hue}, 62%, 70%, ${layer.opacity})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fillStyle = `hsla(${layer.hue}, 55%, 52%, ${layer.opacity * 0.14})`;
        ctx.fill();
      });

      if (!reduced) {
        tick += 1;
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => window.cancelAnimationFrame(rafId);
  }, [seedText, vividness, sleepHours]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="dream-wave-canvas"
      aria-label={`Sleep wave pattern generated from ${seedText}`}
      className="h-52 w-full rounded-xl border border-white/10"
    />
  );
}

export function DreamsView({
  dreams,
  onAddDream,
  onDeleteDream,
  onOpenWorldFromDream,
}: DreamsViewProps) {
  const [selectedId, setSelectedId] = useState<string>(dreams[0]?.id ?? '');
  const activeDream = dreams.find((d) => d.id === selectedId) ?? dreams[0] ?? null;

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [sleepHours, setSleepHours] = useState('7.0');
  const [vividness, setVividness] = useState(3);
  const [mood, setMood] = useState('Reflective');
  const [themesInput, setThemesInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  async function handleAnalyzeAndSave(useAi: boolean) {
    setErrorMsg(null);
    setFormMsg(null);

    const trimmedNotes = notes.trim();
    if (!trimmedNotes) {
      setErrorMsg('Write down what you remember from your dream or memory first.');
      return;
    }

    const parsedHours = Math.min(14, Math.max(1, Number(sleepHours) || 7));

    if (!useAi) {
      const entryTitle = title.trim() || trimmedNotes.slice(0, 42);
      const themes = themesInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const newEntry: DreamEntry = {
        id: `dream-${Date.now()}`,
        title: entryTitle,
        dateISO: new Date().toISOString().slice(0, 10),
        mood: mood.trim() || 'Still',
        themes: themes.length > 0 ? themes : ['Memory', 'Atmosphere'],
        notes: trimmedNotes,
        reflection: 'Saved locally to your dream archive. Analyze anytime when an API key is active.',
        worldPrompt: `Continuous first-person slow walk through a quiet dream environment inspired by: ${trimmedNotes.slice(0, 320)}. Gentle natural lighting and realistic footsteps.`,
        sleepHours: parsedHours,
        vividness,
        imageUrl: DREAM_HERO_IMAGE,
      };
      onAddDream(newEntry);
      setSelectedId(newEntry.id);
      setTitle('');
      setNotes('');
      setThemesInput('');
      setFormMsg('Dream saved to your local archive.');
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/ai/dream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: trimmedNotes }),
      });
      const data = (await res.json()) as {
        title?: string;
        mood?: string;
        themes?: string[];
        reflection?: string;
        worldPrompt?: string;
        error?: string;
      };
      if (!res.ok || !data.title || !data.worldPrompt) {
        setErrorMsg(data.error ?? 'Could not analyze dream right now.');
        return;
      }

      const newEntry: DreamEntry = {
        id: `dream-${Date.now()}`,
        title: title.trim() || data.title,
        dateISO: new Date().toISOString().slice(0, 10),
        mood: data.mood ?? mood,
        themes: Array.isArray(data.themes) && data.themes.length > 0 ? data.themes : ['Dream'],
        notes: trimmedNotes,
        reflection: data.reflection ?? '',
        worldPrompt: data.worldPrompt,
        sleepHours: parsedHours,
        vividness,
        imageUrl: DREAM_HERO_IMAGE,
      };
      onAddDream(newEntry);
      setSelectedId(newEntry.id);
      setTitle('');
      setNotes('');
      setThemesInput('');
      setFormMsg('Dream analyzed and turned into a world prompt.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error analyzing dream.');
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <div className="space-y-10">
      <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-start">
        {/* Selected Dream / Sleep Pattern Visualizer */}
        <section className="space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
              Dream & Memory Journal
            </h1>
            <p className="max-w-2xl text-sm text-[#94A3B8]">
              Record sleep recollections or personal memories. Each entry generates a calm wave print from your sleep duration and vividness, plus a ready first-person prompt for Worlds.
            </p>
          </div>

          {activeDream ? (
            <article className="space-y-5 rounded-2xl border border-white/10 bg-[#0F141D] p-6">
              <div className="grid gap-5 md:grid-cols-2">
                <DreamWaveCanvas
                  seedText={`${activeDream.title}-${activeDream.mood}`}
                  vividness={activeDream.vividness}
                  sleepHours={activeDream.sleepHours}
                />
                <div className="h-52 overflow-hidden rounded-xl border border-white/10 bg-[#0B0F16]">
                  {!imgFailed && activeDream.imageUrl ? (
                    <img
                      src={activeDream.imageUrl}
                      alt={activeDream.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#0F172A] to-[#1E293B] p-6 text-center text-sm text-[#94A3B8]">
                      {activeDream.title}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                  <span className="font-mono tabular-nums">{activeDream.dateISO}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeDream.mood}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{activeDream.sleepHours.toFixed(1)} hrs sleep</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Vividness {activeDream.vividness}/5</span>
                </div>
                <h2 className="font-display text-2xl font-semibold text-white">{activeDream.title}</h2>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">{activeDream.notes}</p>
              </div>

              <div className="space-y-1 border-t border-white/8 pt-4">
                <p className="text-xs font-medium text-[#94A3B8]">Reflection</p>
                <p className="text-sm leading-relaxed text-[#E2E8F0]">{activeDream.reflection}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/8 pt-4">
                <p className="text-xs text-[#94A3B8]">
                  {activeDream.themes.join(' · ')}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenWorldFromDream(activeDream.worldPrompt)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#06111B] transition-colors hover:bg-[#7DD3FC]"
                >
                  Open in Worlds
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </div>
            </article>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#0F141D] p-10 text-center">
              <p className="font-display text-lg text-[#F1F5F9]">No dreams recorded yet</p>
              <p className="mt-1 text-sm text-[#94A3B8]">Use the form alongside to log your first sleep memory.</p>
            </div>
          )}
        </section>

        {/* Log New Dream Form */}
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0F141D] p-6">
          <h2 className="font-display text-lg font-semibold text-white">Log a dream or memory</h2>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="dream-title" className="block text-xs font-medium text-[#CBD5E1]">
                Title (optional)
              </label>
              <input
                id="dream-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Staircase above the harbor"
                className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2 text-sm text-[#F1F5F9] placeholder-[#64748B]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="dream-notes" className="block text-xs font-medium text-[#CBD5E1]">
                What you remember
              </label>
              <textarea
                id="dream-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe places, light, sounds, or emotions from the dream..."
                className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2.5 text-sm leading-relaxed text-[#F1F5F9] placeholder-[#64748B]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="dream-sleep" className="block text-xs font-medium text-[#CBD5E1]">
                  Sleep hours
                </label>
                <input
                  id="dream-sleep"
                  type="number"
                  min={1}
                  max={14}
                  step={0.5}
                  value={sleepHours}
                  onChange={(e) => setSleepHours(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3 py-2 font-mono text-sm tabular-nums text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="dream-vividness" className="block text-xs font-medium tabular-nums text-[#CBD5E1]">
                  Vividness ({vividness}/5)
                </label>
                <div className="flex h-[38px] items-center">
                  <input
                    id="dream-vividness"
                    type="range"
                    min={1}
                    max={5}
                    value={vividness}
                    onChange={(e) => setVividness(Number(e.target.value))}
                    className="w-full accent-[#38BDF8]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="dream-mood" className="block text-xs font-medium text-[#CBD5E1]">
                  Mood
                </label>
                <input
                  id="dream-mood"
                  type="text"
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  placeholder="Still"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3 py-2 text-sm text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="dream-themes" className="block text-xs font-medium text-[#CBD5E1]">
                  Themes (comma separated)
                </label>
                <input
                  id="dream-themes"
                  type="text"
                  value={themesInput}
                  onChange={(e) => setThemesInput(e.target.value)}
                  placeholder="Rain, glass, dawn"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3 py-2 text-sm text-[#F1F5F9]"
                />
              </div>
            </div>

            {errorMsg && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-[#EF4444]/35 bg-[#1F1215] p-3 text-xs text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {formMsg && (
              <p className="text-xs text-[#7DD3FC]">{formMsg}</p>
            )}

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleAnalyzeAndSave(false)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#06111B] transition-colors hover:bg-[#7DD3FC]"
              >
                <Plus className="h-4 w-4" />
                Save Entry
              </button>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => void handleAnalyzeAndSave(true)}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#161F2D] px-4 py-2.5 text-sm font-medium text-[#E2E8F0] transition-colors hover:bg-[#1E2A3C] disabled:opacity-60"
              >
                <Wand2 className="h-4 w-4" />
                {isAnalyzing ? 'Analyzing…' : 'Analyze with AI'}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Archive List */}
      <section className="space-y-4 border-t border-white/8 pt-8">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl font-semibold text-[#F1F5F9]">Archive</h2>
          <span className="font-mono text-xs tabular-nums text-[#94A3B8]">
            {dreams.length} {dreams.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        <div className="divide-y divide-white/8 border-y border-white/8">
          {dreams.map((entry) => {
            const selected = activeDream?.id === entry.id;
            return (
              <div
                key={entry.id}
                className={`flex items-center justify-between gap-4 py-4 transition-colors ${
                  selected ? 'bg-white/[0.03] px-3 -mx-3 rounded-lg' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(entry.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate font-display text-base font-medium text-[#F1F5F9]">
                    {entry.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                    <span className="font-mono tabular-nums">{entry.dateISO}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{entry.mood}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{entry.themes.join(', ')}</span>
                  </p>
                </button>
                <button
                  type="button"
                  aria-label={`Delete '${entry.title}'`}
                  onClick={() => {
                    onDeleteDream(entry.id);
                    if (selectedId === entry.id) {
                      const next = dreams.find((d) => d.id !== entry.id);
                      setSelectedId(next?.id ?? '');
                    }
                  }}
                  className="shrink-0 rounded-lg p-2 text-[#94A3B8] transition-colors hover:bg-white/5 hover:text-[#FCA5A5]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
