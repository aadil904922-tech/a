import test from 'node:test';
import assert from 'node:assert/strict';
import {
  encryptVaultText,
  decryptVaultText,
  isCapsuleSealed,
  formatUnlockCountdown,
  formatCipherPreview,
} from './cryptoVault';

test('encryptVaultText and decryptVaultText round-trip accurately', async () => {
  const secret = 'Note to future self: keep building calm tools that respect attention.';
  const passphrase = 'obsidian-horizon-2036';

  const encrypted = await encryptVaultText(secret, passphrase);
  assert.ok(encrypted.ciphertextBase64.length > 0);
  assert.ok(encrypted.saltBase64.length > 0);
  assert.ok(encrypted.ivBase64.length > 0);
  assert.ok(!encrypted.ciphertextBase64.includes('future self'));

  const decrypted = await decryptVaultText(encrypted, passphrase);
  assert.equal(decrypted, secret);
});

test('decryptVaultText rejects wrong passphrase', async () => {
  const encrypted = await encryptVaultText('Private thought', 'correct-pass');
  await assert.rejects(() => decryptVaultText(encrypted, 'wrong-pass'), /Incorrect passphrase/);
});

test('encryptVaultText validates empty text and short passphrase', async () => {
  await assert.rejects(() => encryptVaultText('   ', 'abcd'), /empty/);
  await assert.rejects(() => encryptVaultText('hello', 'ab'), /at least 4/);
});

test('capsule seal state and countdown calculation', () => {
  const now = Date.parse('2026-12-20T00:00:00Z');
  assert.equal(isCapsuleSealed('2036-12-20T00:00:00Z', now), true);
  assert.equal(isCapsuleSealed('2026-12-19T00:00:00Z', now), false);
  assert.equal(formatUnlockCountdown('2026-12-19T00:00:00Z', now), 'Ready to open');
  assert.match(formatUnlockCountdown('2036-12-20T00:00:00Z', now), /10y/);
});

test('formatCipherPreview truncates long base64 safely', () => {
  const longText = 'A'.repeat(100);
  const preview = formatCipherPreview(longText, 24);
  assert.ok(preview.includes('…'));
  assert.equal(preview.length, 25);
});
