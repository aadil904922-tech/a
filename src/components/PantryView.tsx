import { useState } from 'react';
import { Plus, X, AlertCircle, UtensilsCrossed, Trash2 } from 'lucide-react';
import type { RecipeResult } from '../types/os';
import { COMMON_PANTRY_STAPLES } from '../data/presets';
import { normalizeIngredients, parseIngredientInput } from '../utils/osState';

interface PantryViewProps {
  ingredients: string[];
  recipes: RecipeResult[];
  onChangeIngredients: (next: string[]) => void;
  onAddRecipe: (recipe: RecipeResult) => void;
  onDeleteRecipe: (index: number) => void;
}

export function PantryView({
  ingredients,
  recipes,
  onChangeIngredients,
  onAddRecipe,
  onDeleteRecipe,
}: PantryViewProps) {
  const [inputVal, setInputVal] = useState('');
  const [dietary, setDietary] = useState('No preference');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedRecipeIdx, setSelectedRecipeIdx] = useState(0);

  const activeRecipe = recipes[selectedRecipeIdx] ?? recipes[0] ?? null;

  function addIngredients(raw: string) {
    const parsed = parseIngredientInput(raw);
    if (parsed.length === 0) return;
    onChangeIngredients(normalizeIngredients([...ingredients, ...parsed]));
    setInputVal('');
  }

  function toggleStaple(item: string) {
    if (ingredients.includes(item)) {
      onChangeIngredients(ingredients.filter((i) => i !== item));
    } else {
      onChangeIngredients(normalizeIngredients([...ingredients, item]));
    }
  }

  async function handleGenerate() {
    setErrorMsg(null);
    if (ingredients.length === 0) {
      setErrorMsg('Add at least one ingredient from your fridge or pantry.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/ai/recipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ingredients,
          dietary: dietary === 'No preference' ? '' : dietary,
        }),
      });
      const data = (await res.json()) as RecipeResult & { error?: string };
      if (!res.ok || !data.title || !Array.isArray(data.steps)) {
        setErrorMsg(data.error ?? 'Could not generate a recipe right now.');
        return;
      }

      onAddRecipe({
        title: data.title,
        prepMinutes: Number(data.prepMinutes) || 10,
        cookMinutes: Number(data.cookMinutes) || 15,
        servings: Number(data.servings) || 2,
        summary: data.summary ?? '',
        ingredients: Array.isArray(data.ingredients) ? data.ingredients : ingredients,
        steps: data.steps,
        swapTip: data.swapTip ?? '',
      });
      setSelectedRecipeIdx(0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-10">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
          Pantry Cookbook
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Select whatever is left in your fridge or pantry to generate a practical recipe with what you already have.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr] lg:items-start">
        <section className="space-y-6 rounded-2xl border border-white/10 bg-[#0F141D] p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addIngredients(inputVal);
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="pantry-input" className="sr-only">
              Add ingredients
            </label>
            <input
              id="pantry-input"
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="eggs, spinach, garlic..."
              className="flex-1 rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2 text-sm text-[#F1F5F9] placeholder-[#64748B]"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/12 bg-[#161F2D] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#1E2A3C]"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#CBD5E1]">Selected ({ingredients.length})</p>
              {ingredients.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeIngredients([])}
                  className="text-xs text-[#94A3B8] hover:text-white"
                >
                  Clear all
                </button>
              )}
            </div>
            {ingredients.length === 0 ? (
              <p className="text-xs text-[#64748B]">Nothing added yet. Type above or pick from staples below.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {ingredients.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-label={`Remove ${item}`}
                    onClick={() => onChangeIngredients(ingredients.filter((i) => i !== item))}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/40 bg-[#132234] px-2.5 py-1 text-xs text-[#E0F2FE] hover:border-[#38BDF8]"
                  >
                    <span>{item}</span>
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-white/8 pt-4">
            <p className="text-xs font-medium text-[#94A3B8]">Quick staples</p>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_PANTRY_STAPLES.map((item) => {
                const active = ingredients.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleStaple(item)}
                    className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                      active
                        ? 'border-[#38BDF8] bg-[#38BDF8] text-[#06111B] font-medium'
                        : 'border-white/10 bg-[#0B0F16] text-[#CBD5E1] hover:border-white/25'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dietary-select" className="block text-xs font-medium text-[#CBD5E1]">
              Dietary preference
            </label>
            <select
              id="dietary-select"
              value={dietary}
              onChange={(e) => setDietary(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2 text-sm text-[#F1F5F9]"
            >
              <option>No preference</option>
              <option>Vegetarian</option>
              <option>Vegan</option>
              <option>High protein</option>
              <option>Gluten free</option>
            </select>
          </div>

          {errorMsg && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-[#EF4444]/35 bg-[#1F1215] p-3 text-xs text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate()}
            className="w-full rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#06111B] transition-colors hover:bg-[#7DD3FC] disabled:opacity-60"
          >
            {loading ? 'Composing recipe…' : 'Generate Recipe'}
          </button>
        </section>

        <section className="space-y-6">
          {activeRecipe ? (
            <article className="space-y-6 rounded-2xl border border-white/10 bg-[#0F141D] p-7">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                  <span className="font-mono tabular-nums">Prep {activeRecipe.prepMinutes}m</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Cook {activeRecipe.cookMinutes}m</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Serves {activeRecipe.servings}</span>
                </div>
                <h2 className="font-display text-2xl font-semibold text-white">{activeRecipe.title}</h2>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">{activeRecipe.summary}</p>
              </div>

              <div className="space-y-2 border-t border-white/8 pt-5">
                <h3 className="font-display text-sm font-semibold text-[#F1F5F9]">Ingredients</h3>
                <ul className="grid gap-1.5 text-sm text-[#CBD5E1] sm:grid-cols-2">
                  {activeRecipe.ingredients.map((ing) => (
                    <li key={ing} className="leading-snug">
                      {ing}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3 border-t border-white/8 pt-5">
                <h3 className="font-display text-sm font-semibold text-[#F1F5F9]">Method</h3>
                <ol className="space-y-3 text-sm leading-relaxed text-[#E2E8F0]">
                  {activeRecipe.steps.map((step, idx) => (
                    <li key={step} className="flex gap-3">
                      <span className="font-mono text-xs tabular-nums text-[#7DD3FC]">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {activeRecipe.swapTip && (
                <div className="border-t border-white/8 pt-4 text-xs text-[#94A3B8]">
                  <span className="font-medium text-[#CBD5E1]">Swap tip: </span>
                  {activeRecipe.swapTip}
                </div>
              )}
            </article>
          ) : (
            <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-white/8 bg-[#0F141D] p-10 text-center">
              <UtensilsCrossed className="mb-3 h-8 w-8 text-[#64748B]" />
              <p className="font-display text-lg text-[#F1F5F9]">Ready when your pantry is</p>
              <p className="mt-1 max-w-sm text-sm text-[#94A3B8]">
                Choose a few ingredients on the left and generate a step-by-step recipe tailored to what you have on hand.
              </p>
            </div>
          )}

          {recipes.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-medium text-[#F1F5F9]">Saved recipes</h3>
              <div className="divide-y divide-white/8 border-y border-white/8">
                {recipes.map((r, idx) => (
                  <div key={`${r.title}-${idx}`} className="flex items-center justify-between gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedRecipeIdx(idx)}
                      className={`min-w-0 flex-1 text-left text-sm ${
                        selectedRecipeIdx === idx ? 'font-medium text-[#7DD3FC]' : 'text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      {r.title}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete recipe '${r.title}'`}
                      onClick={() => onDeleteRecipe(idx)}
                      className="rounded-lg p-1.5 text-[#94A3B8] hover:text-[#FCA5A5]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
