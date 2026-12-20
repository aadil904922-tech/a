import { useState } from 'react';
import { Send, AlertCircle, Check, Trash2, Plus } from 'lucide-react';
import type { CompanionMessage, FocusTask, LifeSimulationResult } from '../types/os';
import { sortFocusTasks } from '../utils/osState';

interface MindViewProps {
  messages: CompanionMessage[];
  lastInteractionId: string | null;
  simulations: LifeSimulationResult[];
  tasks: FocusTask[];
  onAddMessages: (msgs: CompanionMessage[], nextInteractionId: string | null) => void;
  onClearMessages: () => void;
  onAddSimulation: (sim: LifeSimulationResult) => void;
  onSetTasks: (tasks: FocusTask[]) => void;
}

type MindTab = 'companion' | 'lifesim' | 'tasks';

export function MindView({
  messages,
  lastInteractionId,
  simulations,
  tasks,
  onAddMessages,
  onClearMessages,
  onAddSimulation,
  onSetTasks,
}: MindViewProps) {
  const [tab, setTab] = useState<MindTab>('companion');

  // Companion state
  const [thoughtInput, setThoughtInput] = useState('');
  const [companionLoading, setCompanionLoading] = useState(false);
  const [companionError, setCompanionError] = useState<string | null>(null);

  // Life Sim state
  const [currentRole, setCurrentRole] = useState('');
  const [strengths, setStrengths] = useState('');
  const [dilemma, setDilemma] = useState('');
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  // Tasks state
  const [brainDump, setBrainDump] = useState('');
  const [quickTask, setQuickTask] = useState('');
  const [taskLoading, setTaskLoading] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);

  const sortedTasks = sortFocusTasks(tasks);

  async function handleSendThought(e: React.FormEvent) {
    e.preventDefault();
    setCompanionError(null);
    const trimmed = thoughtInput.trim();
    if (!trimmed) {
      setCompanionError('Write a thought or question first.');
      return;
    }

    const userMsg: CompanionMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestampISO: new Date().toISOString(),
    };

    setCompanionLoading(true);
    try {
      const res = await fetch('/api/ai/companion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          previousInteractionId: lastInteractionId ?? undefined,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        interactionId?: string;
        error?: string;
      };
      if (!res.ok || !data.reply) {
        setCompanionError(data.error ?? 'Could not reach Thought Mirror.');
        return;
      }

      const aiMsg: CompanionMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestampISO: new Date().toISOString(),
      };
      onAddMessages([userMsg, aiMsg], data.interactionId ?? lastInteractionId);
      setThoughtInput('');
    } catch (err) {
      setCompanionError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setCompanionLoading(false);
    }
  }

  async function handleSimulatePaths(e: React.FormEvent) {
    e.preventDefault();
    setSimError(null);
    if (!currentRole.trim() || !dilemma.trim()) {
      setSimError('Enter both your current path and the decision you want to test.');
      return;
    }

    setSimLoading(true);
    try {
      const res = await fetch('/api/ai/lifesim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentRole: currentRole.trim(),
          strengths: strengths.trim(),
          dilemma: dilemma.trim(),
        }),
      });
      const data = (await res.json()) as {
        summary?: string;
        paths?: LifeSimulationResult['paths'];
        error?: string;
      };
      if (!res.ok || !data.paths) {
        setSimError(data.error ?? 'Could not run life-path simulation.');
        return;
      }

      onAddSimulation({
        dilemma: dilemma.trim(),
        summary: data.summary ?? '',
        paths: data.paths,
        createdAtISO: new Date().toISOString().slice(0, 10),
      });
      setDilemma('');
    } catch (err) {
      setSimError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setSimLoading(false);
    }
  }

  async function handleAnticipateTasks() {
    setTaskError(null);
    if (!brainDump.trim()) {
      setTaskError('Write a quick note about what is coming up first.');
      return;
    }

    setTaskLoading(true);
    try {
      const res = await fetch('/api/ai/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brainDump: brainDump.trim() }),
      });
      const data = (await res.json()) as {
        tasks?: Array<{
          title: string;
          reason: string;
          priority: 'high' | 'medium' | 'low';
          minutes: number;
        }>;
        error?: string;
      };
      if (!res.ok || !data.tasks) {
        setTaskError(data.error ?? 'Could not organize tasks.');
        return;
      }

      const generated: FocusTask[] = data.tasks.map((t, idx) => ({
        id: `task-ai-${Date.now()}-${idx}`,
        title: t.title,
        reason: t.reason,
        priority: t.priority,
        minutes: Math.max(2, Number(t.minutes) || 10),
        completed: false,
      }));
      onSetTasks([...generated, ...tasks]);
      setBrainDump('');
    } catch (err) {
      setTaskError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setTaskLoading(false);
    }
  }

  function handleAddManualTask(e: React.FormEvent) {
    e.preventDefault();
    const clean = quickTask.trim();
    if (!clean) return;
    onSetTasks([
      {
        id: `task-${Date.now()}`,
        title: clean,
        reason: 'Added manually',
        priority: 'medium',
        minutes: 10,
        completed: false,
      },
      ...tasks,
    ]);
    setQuickTask('');
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
            Companion & Simulation
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Reflect with your thought mirror, test multi-year career branches, or turn loose notes into focused tasks.
          </p>
        </div>

        {/* Segmented Control */}
        <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#0F141D] p-1" role="tablist" aria-label="Mind tools">
          {(
            [
              { id: 'companion', label: 'Thought Mirror' },
              { id: 'lifesim', label: 'Life Simulator' },
              { id: 'tasks', label: 'Focus Tasks' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                tab === item.id
                  ? 'bg-[#38BDF8] text-[#06111B]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab 1: Thought Mirror */}
      {tab === 'companion' && (
        <section className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          <div className="flex min-h-[420px] flex-col rounded-2xl border border-white/10 bg-[#0F141D] p-6">
            <div className="flex flex-1 flex-col space-y-5 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                  <p className="font-display text-lg text-[#F1F5F9]">A quiet place to think out loud</p>
                  <p className="mx-auto mt-2 max-w-md text-sm text-[#94A3B8]">
                    Write in English, Hindi, or Hinglish. The mirror highlights assumptions underneath what you said and asks one clarifying question.
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#1D283A] text-[#F1F5F9]'
                          : 'border border-white/8 bg-[#0B0F16] text-[#CBD5E1]'
                      }`}
                    >
                      <p className="mb-1 text-xs font-medium text-[#94A3B8]">
                        {msg.role === 'user' ? 'You' : 'Antara Mirror'}
                      </p>
                      <p>{msg.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {companionError && (
              <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-[#EF4444]/35 bg-[#1F1215] p-3 text-xs text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{companionError}</span>
              </div>
            )}

            <form onSubmit={handleSendThought} className="mt-4 flex items-center gap-2 border-t border-white/8 pt-4">
              <label htmlFor="thought-input" className="sr-only">
                Your thought
              </label>
              <input
                id="thought-input"
                type="text"
                value={thoughtInput}
                onChange={(e) => setThoughtInput(e.target.value)}
                placeholder="Share what feels heavy, exciting, or unclear right now..."
                className="flex-1 rounded-lg border border-white/10 bg-[#0B0F16] px-4 py-2.5 text-sm text-[#F1F5F9] placeholder-[#64748B]"
              />
              <button
                type="submit"
                disabled={companionLoading}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#06111B] transition-colors hover:bg-[#7DD3FC] disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {companionLoading ? 'Thinking…' : 'Reflect'}
              </button>
            </form>
          </div>

          <aside className="space-y-4">
            <h2 className="font-display text-base font-medium text-[#F1F5F9]">Prompts to begin</h2>
            <div className="space-y-2">
              {[
                'I keep starting ambitious ideas but losing focus in week two.',
                'Part of me wants stability, part of me wants to build my own product.',
                'What am I postponing today because it feels slightly uncomfortable?',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setThoughtInput(prompt)}
                  className="block w-full rounded-xl border border-white/8 bg-[#0F141D] px-4 py-3 text-left text-sm text-[#CBD5E1] transition-colors hover:border-[#38BDF8]/40 hover:text-white"
                >
                  {prompt}
                </button>
              ))}
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearMessages}
                className="text-xs text-[#94A3B8] underline-offset-4 hover:text-[#F1F5F9] hover:underline"
              >
                Clear conversation
              </button>
            )}
          </aside>
        </section>
      )}

      {/* Tab 2: Life Path Simulator */}
      {tab === 'lifesim' && (
        <section className="space-y-8">
          <form
            onSubmit={handleSimulatePaths}
            className="grid gap-4 rounded-2xl border border-white/10 bg-[#0F141D] p-6 md:grid-cols-2"
          >
            <div className="space-y-1.5">
              <label htmlFor="sim-role" className="block text-xs font-medium text-[#CBD5E1]">
                Current role or stage
              </label>
              <input
                id="sim-role"
                type="text"
                value={currentRole}
                onChange={(e) => setCurrentRole(e.target.value)}
                placeholder="Final-year CS student / Frontend engineer"
                className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2 text-sm text-[#F1F5F9] placeholder-[#64748B]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sim-strengths" className="block text-xs font-medium text-[#CBD5E1]">
                Strengths & energy (optional)
              </label>
              <input
                id="sim-strengths"
                type="text"
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
                placeholder="Visual design, systems thinking, rapid prototyping"
                className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2 text-sm text-[#F1F5F9] placeholder-[#64748B]"
              />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="sim-dilemma" className="block text-xs font-medium text-[#CBD5E1]">
                Decision or path you want to explore
              </label>
              <textarea
                id="sim-dilemma"
                rows={2}
                value={dilemma}
                onChange={(e) => setDilemma(e.target.value)}
                placeholder="Join an early hardware startup vs. pursue independent product studio vs. go deep in AI research"
                className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2 text-sm text-[#F1F5F9] placeholder-[#64748B]"
              />
            </div>
            {simError && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-[#EF4444]/35 bg-[#1F1215] p-3 text-xs text-[#FCA5A5] md:col-span-2">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{simError}</span>
              </div>
            )}
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={simLoading}
                className="whitespace-nowrap rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#06111B] transition-colors hover:bg-[#7DD3FC] disabled:opacity-60"
              >
                {simLoading ? 'Simulating paths…' : 'Simulate 3 Paths'}
              </button>
            </div>
          </form>

          {simulations.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-[#0F141D] p-10 text-center">
              <p className="font-display text-lg text-[#F1F5F9]">No saved simulations yet</p>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Test a crossroads above to compare daily realities, upsides, and honest trade-offs over five years.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {simulations.map((sim, sIdx) => (
                <article key={`${sim.createdAtISO}-${sIdx}`} className="space-y-5 border-t border-white/10 pt-6">
                  <div className="space-y-1">
                    <p className="font-mono text-xs text-[#94A3B8]">{sim.createdAtISO}</p>
                    <h2 className="font-display text-xl font-semibold text-white">{sim.dilemma}</h2>
                    {sim.summary && <p className="text-sm text-[#CBD5E1]">{sim.summary}</p>}
                  </div>

                  <div className="grid gap-6 md:grid-cols-3">
                    {sim.paths.map((p, idx) => (
                      <div key={p.title} className="space-y-3 border-t border-white/10 pt-4">
                        <p className="text-xs text-[#94A3B8]">
                          0{idx + 1}. {p.horizon}
                        </p>
                        <h3 className="font-display text-lg font-medium text-white">{p.title}</h3>
                        <p className="text-sm leading-relaxed text-[#CBD5E1]">{p.dailyReality}</p>
                        <dl className="space-y-2 text-xs">
                          <div>
                            <dt className="text-[#94A3B8]">Upside</dt>
                            <dd className="mt-0.5 text-[#E2E8F0]">{p.upside}</dd>
                          </div>
                          <div>
                            <dt className="text-[#94A3B8]">Trade-off</dt>
                            <dd className="mt-0.5 text-[#E2E8F0]">{p.tradeoff}</dd>
                          </div>
                          <div>
                            <dt className="text-[#94A3B8]">First step</dt>
                            <dd className="mt-0.5 text-[#7DD3FC]">{p.firstStep}</dd>
                          </div>
                        </dl>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Anticipatory Tasks */}
      {tab === 'tasks' && (
        <section className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-start">
          <div className="space-y-4">
            <form onSubmit={handleAddManualTask} className="flex items-center gap-2">
              <label htmlFor="manual-task-input" className="sr-only">
                Add task
              </label>
              <input
                id="manual-task-input"
                type="text"
                value={quickTask}
                onChange={(e) => setQuickTask(e.target.value)}
                placeholder="Add a focused task directly..."
                className="flex-1 rounded-lg border border-white/10 bg-[#0F141D] px-4 py-2.5 text-sm text-[#F1F5F9] placeholder-[#64748B]"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/12 bg-[#161F2D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E2A3C]"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>

            <div className="divide-y divide-white/8 border-y border-white/8">
              {sortedTasks.map((task) => (
                <div key={task.id} className="flex items-start justify-between gap-4 py-4">
                  <button
                    type="button"
                    onClick={() =>
                      onSetTasks(
                        tasks.map((t) =>
                          t.id === task.id ? { ...t, completed: !t.completed } : t,
                        ),
                      )
                    }
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                        task.completed
                          ? 'border-[#38BDF8] bg-[#38BDF8] text-[#06111B]'
                          : 'border-white/25 bg-transparent'
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span className="min-w-0 space-y-1">
                      <span
                        className={`block text-sm font-medium ${
                          task.completed ? 'text-[#64748B] line-through' : 'text-[#F1F5F9]'
                        }`}
                      >
                        {task.title}
                      </span>
                      <span className="block text-xs text-[#94A3B8]">
                        {task.priority} priority
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{task.minutes} min</span>
                        {task.reason && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{task.reason}</span>
                          </>
                        )}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete task '${task.title}'`}
                    onClick={() => onSetTasks(tasks.filter((t) => t.id !== task.id))}
                    className="shrink-0 rounded-lg p-2 text-[#94A3B8] hover:bg-white/5 hover:text-[#FCA5A5]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0F141D] p-6">
            <h2 className="font-display text-lg font-semibold text-white">Anticipate next steps</h2>
            <p className="text-sm text-[#94A3B8]">
              Drop raw thoughts about your week and extract the quiet high-leverage actions before they slip.
            </p>
            <textarea
              rows={5}
              value={brainDump}
              onChange={(e) => setBrainDump(e.target.value)}
              aria-label="Context for anticipating tasks"
              placeholder="Shipping the prototype on Friday, need to check hosting, write a short note to my cofounder, buy groceries..."
              className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2.5 text-sm leading-relaxed text-[#F1F5F9] placeholder-[#64748B]"
            />
            {taskError && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-[#EF4444]/35 bg-[#1F1215] p-3 text-xs text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{taskError}</span>
              </div>
            )}
            <button
              type="button"
              disabled={taskLoading}
              onClick={() => void handleAnticipateTasks()}
              className="w-full rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#06111B] transition-colors hover:bg-[#7DD3FC] disabled:opacity-60"
            >
              {taskLoading ? 'Organizing…' : 'Generate Focus Tasks'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
