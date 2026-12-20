import { useEffect, useState } from 'react';
import {
  Compass,
  Moon,
  MessageSquare,
  Lock,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  CompanionMessage,
  DreamEntry,
  FocusTask,
  LifeSimulationResult,
  RecipeResult,
  VaultEntry,
  WorkspaceView,
  WorldPreset,
} from './types/os';
import {
  DREAM_HERO_IMAGE,
  INITIAL_DREAMS,
  INITIAL_TASKS,
  WORLD_PRESETS,
} from './data/presets';
import { loadStoredJson, saveStoredJson } from './utils/osState';
import { WorldsView } from './components/WorldsView';
import { DreamsView } from './components/DreamsView';
import { MindView } from './components/MindView';
import { VaultView } from './components/VaultView';
import { PantryView } from './components/PantryView';
import { QuickLogModal } from './components/QuickLogModal';

const STORAGE_KEYS = {
  dreams: 'antara_os_dreams_v1',
  vault: 'antara_os_vault_v1',
  messages: 'antara_os_messages_v1',
  interactionId: 'antara_os_interaction_id_v1',
  simulations: 'antara_os_simulations_v1',
  tasks: 'antara_os_tasks_v1',
  ingredients: 'antara_os_ingredients_v1',
  recipes: 'antara_os_recipes_v1',
} as const;

const NAV_ITEMS: Array<{ id: WorkspaceView; label: string; icon: typeof Compass }> = [
  { id: 'worlds', label: 'Worlds', icon: Compass },
  { id: 'dreams', label: 'Dreams', icon: Moon },
  { id: 'mind', label: 'Companion', icon: MessageSquare },
  { id: 'vault', label: 'Vault', icon: Lock },
  { id: 'pantry', label: 'Pantry', icon: UtensilsCrossed },
];

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('view') as WorkspaceView | null;
    if (requested && NAV_ITEMS.some((i) => i.id === requested)) {
      return requested;
    }
    return 'worlds';
  });

  const [selectedWorldId, setSelectedWorldId] = useState<string>(WORLD_PRESETS[0].id);
  const [customWorldPrompt, setCustomWorldPrompt] = useState<string>(WORLD_PRESETS[0].prompt);
  const [quickLogOpen, setQuickLogOpen] = useState(false);

  const [dreams, setDreams] = useState<DreamEntry[]>(() =>
    loadStoredJson<DreamEntry[]>(STORAGE_KEYS.dreams, INITIAL_DREAMS),
  );
  const [vaultEntries, setVaultEntries] = useState<VaultEntry[]>(() =>
    loadStoredJson<VaultEntry[]>(STORAGE_KEYS.vault, []),
  );
  const [messages, setMessages] = useState<CompanionMessage[]>(() =>
    loadStoredJson<CompanionMessage[]>(STORAGE_KEYS.messages, []),
  );
  const [lastInteractionId, setLastInteractionId] = useState<string | null>(() =>
    loadStoredJson<string | null>(STORAGE_KEYS.interactionId, null),
  );
  const [simulations, setSimulations] = useState<LifeSimulationResult[]>(() =>
    loadStoredJson<LifeSimulationResult[]>(STORAGE_KEYS.simulations, []),
  );
  const [tasks, setTasks] = useState<FocusTask[]>(() =>
    loadStoredJson<FocusTask[]>(STORAGE_KEYS.tasks, INITIAL_TASKS),
  );
  const [ingredients, setIngredients] = useState<string[]>(() =>
    loadStoredJson<string[]>(STORAGE_KEYS.ingredients, ['eggs', 'spinach', 'garlic', 'rice']),
  );
  const [recipes, setRecipes] = useState<RecipeResult[]>(() =>
    loadStoredJson<RecipeResult[]>(STORAGE_KEYS.recipes, []),
  );

  useEffect(() => saveStoredJson(STORAGE_KEYS.dreams, dreams), [dreams]);
  useEffect(() => saveStoredJson(STORAGE_KEYS.vault, vaultEntries), [vaultEntries]);
  useEffect(() => saveStoredJson(STORAGE_KEYS.messages, messages), [messages]);
  useEffect(() => saveStoredJson(STORAGE_KEYS.interactionId, lastInteractionId), [lastInteractionId]);
  useEffect(() => saveStoredJson(STORAGE_KEYS.simulations, simulations), [simulations]);
  useEffect(() => saveStoredJson(STORAGE_KEYS.tasks, tasks), [tasks]);
  useEffect(() => saveStoredJson(STORAGE_KEYS.ingredients, ingredients), [ingredients]);
  useEffect(() => saveStoredJson(STORAGE_KEYS.recipes, recipes), [recipes]);

  function handleSelectWorld(preset: WorldPreset) {
    setSelectedWorldId(preset.id);
    setCustomWorldPrompt(preset.prompt);
  }

  function handleOpenWorldFromDream(worldPrompt: string) {
    setCustomWorldPrompt(worldPrompt);
    setActiveView('worlds');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleNavigate(view: WorkspaceView) {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleQuickTask(title: string) {
    setTasks((prev) => [
      {
        id: `task-quick-${Date.now()}`,
        title,
        reason: 'Captured via Quick Log',
        priority: 'high',
        minutes: 10,
        completed: false,
      },
      ...prev,
    ]);
  }

  function handleQuickDream(notes: string) {
    setDreams((prev) => [
      {
        id: `dream-quick-${Date.now()}`,
        title: notes.slice(0, 42),
        dateISO: new Date().toISOString().slice(0, 10),
        mood: 'Captured',
        themes: ['Note'],
        notes,
        reflection: 'Captured quickly. Open Analyze with AI anytime to expand.',
        worldPrompt: `Continuous first-person slow walk through a serene dream setting inspired by: ${notes.slice(0, 300)}.`,
        sleepHours: 7,
        vividness: 3,
        imageUrl: DREAM_HERO_IMAGE,
      },
      ...prev,
    ]);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#090C11] text-[#F1F5F9]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#090C11]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single text wordmark */}
          <a
            href="#worlds"
            onClick={(e) => {
              e.preventDefault();
              handleNavigate('worlds');
            }}
            className="whitespace-nowrap shrink-0 font-display text-lg font-semibold tracking-tight text-white"
          >
            Antara OS
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors ${
                    active ? 'text-white' : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#38BDF8]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            type="button"
            onClick={() => setQuickLogOpen(true)}
            className="whitespace-nowrap shrink-0 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#06111B] transition-colors hover:bg-[#7DD3FC]"
          >
            Quick Log
          </button>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-8 sm:px-6 md:pb-16 lg:px-8">
        {activeView === 'worlds' && (
          <WorldsView
            selectedWorldId={selectedWorldId}
            customPrompt={customWorldPrompt}
            onSelectWorld={handleSelectWorld}
            onChangePrompt={setCustomWorldPrompt}
          />
        )}

        {activeView === 'dreams' && (
          <DreamsView
            dreams={dreams}
            onAddDream={(entry) => setDreams((prev) => [entry, ...prev])}
            onDeleteDream={(id) => setDreams((prev) => prev.filter((d) => d.id !== id))}
            onOpenWorldFromDream={handleOpenWorldFromDream}
          />
        )}

        {activeView === 'mind' && (
          <MindView
            messages={messages}
            lastInteractionId={lastInteractionId}
            simulations={simulations}
            tasks={tasks}
            onAddMessages={(newMsgs, nextId) => {
              setMessages((prev) => [...prev, ...newMsgs]);
              setLastInteractionId(nextId);
            }}
            onClearMessages={() => {
              setMessages([]);
              setLastInteractionId(null);
            }}
            onAddSimulation={(sim) => setSimulations((prev) => [sim, ...prev])}
            onSetTasks={setTasks}
          />
        )}

        {activeView === 'vault' && (
          <VaultView
            entries={vaultEntries}
            onAddEntry={(entry) => setVaultEntries((prev) => [entry, ...prev])}
            onDeleteEntry={(id) => setVaultEntries((prev) => prev.filter((e) => e.id !== id))}
          />
        )}

        {activeView === 'pantry' && (
          <PantryView
            ingredients={ingredients}
            recipes={recipes}
            onChangeIngredients={setIngredients}
            onAddRecipe={(recipe) => setRecipes((prev) => [recipe, ...prev])}
            onDeleteRecipe={(idx) => setRecipes((prev) => prev.filter((_, i) => i !== idx))}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden border-t border-white/8 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 text-xs text-[#64748B] lg:px-8">
          <span>Antara OS · Personal spatial workspace</span>
          <span>Vault entries encrypted locally in your browser</span>
        </div>
      </footer>

      {/* Compact Mobile Bottom Nav (< 15% combined sticky height) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/10 bg-[#090C11]/95 backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                active ? 'text-[#38BDF8]' : 'text-[#94A3B8]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <QuickLogModal
        open={quickLogOpen}
        onClose={() => setQuickLogOpen(false)}
        onQuickTask={handleQuickTask}
        onQuickDream={handleQuickDream}
        onNavigate={handleNavigate}
      />
    </div>
  );
}
