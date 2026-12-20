import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDreamWaveLayers,
  normalizeIngredients,
  parseIngredientInput,
  sortFocusTasks,
} from './osState';

test('parseIngredientInput splits, trims, lowercases, and deduplicates', () => {
  const parsed = parseIngredientInput('Eggs, spinach; GARLIC\n eggs , Rice ');
  assert.deepEqual(parsed, ['eggs', 'spinach', 'garlic', 'rice']);
  assert.deepEqual(normalizeIngredients(['  ', 'Tomato', 'tomato']), ['tomato']);
});

test('sortFocusTasks puts incomplete high priority shorter tasks first', () => {
  const sorted = sortFocusTasks([
    { id: '1', title: 'Done high', reason: '', priority: 'high', minutes: 2, completed: true },
    { id: '2', title: 'Low task', reason: '', priority: 'low', minutes: 5, completed: false },
    { id: '3', title: 'High long', reason: '', priority: 'high', minutes: 20, completed: false },
    { id: '4', title: 'High quick', reason: '', priority: 'high', minutes: 5, completed: false },
  ]);
  assert.deepEqual(sorted.map((t) => t.id), ['4', '3', '2', '1']);
});

test('computeDreamWaveLayers is deterministic and reacts to vividness', () => {
  const a = computeDreamWaveLayers('Monoliths', 3, 7);
  const b = computeDreamWaveLayers('Monoliths', 3, 7);
  const c = computeDreamWaveLayers('Monoliths', 5, 7);
  assert.deepEqual(a, b);
  assert.ok(c.length >= a.length);
  assert.ok(c[0].amplitude > a[0].amplitude);
});
