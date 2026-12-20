import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorldSetupEvent,
  canTriggerSteer,
  formatSessionClock,
  mapKeyboardEventToGenieKey,
} from './worldPrompt';

test('mapKeyboardEventToGenieKey maps only trained movement and camera keys', () => {
  assert.equal(mapKeyboardEventToGenieKey('KeyW'), 'key_w');
  assert.equal(mapKeyboardEventToGenieKey('KeyA'), 'key_a');
  assert.equal(mapKeyboardEventToGenieKey('KeyS'), 'key_s');
  assert.equal(mapKeyboardEventToGenieKey('KeyD'), 'key_d');
  assert.equal(mapKeyboardEventToGenieKey('ArrowUp'), 'arrow_up');
  assert.equal(mapKeyboardEventToGenieKey('ArrowRight'), 'arrow_right');
  assert.equal(mapKeyboardEventToGenieKey('Space'), null);
  assert.equal(mapKeyboardEventToGenieKey('KeyE'), null);
});

test('buildWorldSetupEvent omits type field and rejects empty or oversized prompts', () => {
  const evt = buildWorldSetupEvent('  Walk slowly through misty courtyard rain.  ');
  assert.equal(evt.event_type, 'world_setup');
  assert.equal(evt.world_prompt.text, 'Walk slowly through misty courtyard rain.');
  assert.equal('type' in evt.world_prompt, false);

  assert.throws(() => buildWorldSetupEvent('   '), /Describe the world/);
  assert.throws(() => buildWorldSetupEvent('x'.repeat(61_000)), /60 KB/);
});

test('canTriggerSteer enforces 2 second cooldown', () => {
  assert.equal(canTriggerSteer(0, 1000), true);
  assert.equal(canTriggerSteer(1000, 2500), false);
  assert.equal(canTriggerSteer(1000, 3000), true);
});

test('formatSessionClock renders clamped mm:ss', () => {
  assert.equal(formatSessionClock(120), '2:00');
  assert.equal(formatSessionClock(65), '1:05');
  assert.equal(formatSessionClock(0), '0:00');
  assert.equal(formatSessionClock(-5), '0:00');
});
