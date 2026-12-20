import { useState } from 'react';
import { Lock, Unlock, Trash2, AlertCircle, ShieldCheck } from 'lucide-react';
import type { VaultEntry } from '../types/os';
import {
  decryptVaultText,
  encryptVaultText,
  formatCipherPreview,
  formatUnlockCountdown,
  isCapsuleSealed,
} from '../utils/cryptoVault';
import { CAPSULE_HERO_IMAGE } from '../data/presets';

interface VaultViewProps {
  entries: VaultEntry[];
  onAddEntry: (entry: VaultEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export function VaultView({ entries, onAddEntry, onDeleteEntry }: VaultViewProps) {
  const defaultTenYearDate = `${new Date().getFullYear() + 10}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<'capsule' | 'memory'>('capsule');
  const [unlockDate, setUnlockDate] = useState(defaultTenYearDate);
  const [secretText, setSecretText] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [encrypting, setEncrypting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Per-entry unlock state kept strictly in transient React memory
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [unlockPass, setUnlockPass] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [revealedText, setRevealedText] = useState<Record<string, string>>({});
  const [imgFailed, setImgFailed] = useState(false);

  async function handleEncrypt(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!label.trim()) {
      setFormError('Give this record a short title.');
      return;
    }

    setEncrypting(true);
    try {
      const payload = await encryptVaultText(secretText, passphrase);
      const entry: VaultEntry = {
        id: `vault-${Date.now()}`,
        label: label.trim(),
        kind,
        createdAtISO: new Date().toISOString().slice(0, 10),
        unlockDateISO:
          kind === 'capsule'
            ? new Date(`${unlockDate}T00:00:00Z`).toISOString()
            : new Date().toISOString(),
        saltBase64: payload.saltBase64,
        ivBase64: payload.ivBase64,
        ciphertextBase64: payload.ciphertextBase64,
      };
      onAddEntry(entry);
      setLabel('');
      setSecretText('');
      setPassphrase('');
      setFormSuccess(
        kind === 'capsule'
          ? 'Encrypted locally and sealed in your Time Capsule.'
          : 'Encrypted locally with AES-GCM-256.',
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Encryption failed.');
    } finally {
      setEncrypting(false);
    }
  }

  async function handleUnlock(entry: VaultEntry) {
    setUnlockError(null);
    try {
      const plaintext = await decryptVaultText(
        {
          saltBase64: entry.saltBase64,
          ivBase64: entry.ivBase64,
          ciphertextBase64: entry.ciphertextBase64,
        },
        unlockPass,
      );
      setRevealedText((prev) => ({ ...prev, [entry.id]: plaintext }));
      setUnlockingId(null);
      setUnlockPass('');
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Incorrect passphrase.');
    }
  }

  return (
    <div className="space-y-10">
      <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:items-start">
        <section className="space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
              Memory Vault & Time Capsule
            </h1>
            <p className="max-w-xl text-sm text-[#94A3B8]">
              Thoughts are encrypted directly inside your browser using PBKDF2-SHA256 and AES-GCM-256. Passphrases and plaintext never leave this device.
            </p>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0F141D]">
            <div className="aspect-[16/9] w-full bg-[#0B0F16]">
              {!imgFailed ? (
                <img
                  src={CAPSULE_HERO_IMAGE}
                  alt="Smoked titanium and sapphire glass prism representing encrypted time capsule storage"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#0F172A] to-[#172133]">
                  <ShieldCheck className="h-10 w-10 text-[#F59E0B]/70" />
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 px-5 py-3 text-xs text-[#CBD5E1]">
              <span>Local browser encryption</span>
              <span className="font-mono tabular-nums text-[#94A3B8]">
                {entries.length} {entries.length === 1 ? 'record' : 'records'} stored
              </span>
            </div>
          </div>
        </section>

        {/* Seal Form */}
        <form
          onSubmit={handleEncrypt}
          className="space-y-4 rounded-2xl border border-white/10 bg-[#0F141D] p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-white">Seal a new record</h2>
            <div className="inline-flex rounded-lg border border-white/10 bg-[#0B0F16] p-0.5">
              <button
                type="button"
                onClick={() => setKind('capsule')}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                  kind === 'capsule' ? 'bg-[#F59E0B] text-[#140D02]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Time Capsule
              </button>
              <button
                type="button"
                onClick={() => setKind('memory')}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                  kind === 'memory' ? 'bg-[#38BDF8] text-[#06111B]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Private Note
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="vault-label" className="block text-xs font-medium text-[#CBD5E1]">
              Record title
            </label>
            <input
              id="vault-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Letter to my 2036 self"
              className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2 text-sm text-[#F1F5F9] placeholder-[#64748B]"
            />
          </div>

          {kind === 'capsule' && (
            <div className="space-y-1.5">
              <label htmlFor="vault-unlock-date" className="block text-xs font-medium text-[#CBD5E1]">
                Target unlock date
              </label>
              <input
                id="vault-unlock-date"
                type="date"
                value={unlockDate}
                onChange={(e) => setUnlockDate(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2 font-mono text-sm tabular-nums text-[#F1F5F9]"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="vault-secret" className="block text-xs font-medium text-[#CBD5E1]">
              Thought or message to encrypt
            </label>
            <textarea
              id="vault-secret"
              rows={4}
              value={secretText}
              onChange={(e) => setSecretText(e.target.value)}
              placeholder="Write what matters right now—your priorities, hopes, and honest snapshot of today..."
              className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2.5 text-sm leading-relaxed text-[#F1F5F9] placeholder-[#64748B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="vault-passphrase" className="block text-xs font-medium text-[#CBD5E1]">
              Encryption passphrase
            </label>
            <input
              id="vault-passphrase"
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Minimum 4 characters"
              className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2 text-sm text-[#F1F5F9] placeholder-[#64748B]"
            />
          </div>

          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-[#EF4444]/35 bg-[#1F1215] p-3 text-xs text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
          {formSuccess && <p className="text-xs text-[#7DD3FC]">{formSuccess}</p>}

          <button
            type="submit"
            disabled={encrypting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#06111B] transition-colors hover:bg-[#7DD3FC] disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {encrypting ? 'Encrypting…' : kind === 'capsule' ? 'Encrypt & Seal Capsule' : 'Encrypt & Store'}
          </button>
        </form>
      </div>

      {/* Stored Encrypted Records */}
      <section className="space-y-4 border-t border-white/8 pt-8">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl font-semibold text-[#F1F5F9]">Encrypted archive</h2>
          <span className="font-mono text-xs tabular-nums text-[#94A3B8]">
            AES-GCM-256
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-[#0F141D] p-10 text-center">
            <p className="font-display text-lg text-[#F1F5F9]">Your vault is empty</p>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Encrypt a private thought or seal a 10-year time capsule above.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/8 border-y border-white/8">
            {entries.map((entry) => {
              const sealed = entry.kind === 'capsule' && isCapsuleSealed(entry.unlockDateISO);
              const revealed = revealedText[entry.id];
              const isPrompting = unlockingId === entry.id;

              return (
                <article key={entry.id} className="space-y-3 py-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                        <span className={sealed ? 'text-[#F59E0B]' : 'text-[#7DD3FC]'}>
                          {entry.kind === 'capsule'
                            ? sealed
                              ? `Sealed · ${formatUnlockCountdown(entry.unlockDateISO)}`
                              : 'Capsule ready to open'
                            : 'Encrypted note'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Created {entry.createdAtISO}</span>
                      </div>
                      <h3 className="font-display text-lg font-medium text-white">{entry.label}</h3>
                      {!revealed && (
                        <p className="font-mono text-xs text-[#64748B]">
                          {formatCipherPreview(entry.ciphertextBase64)}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {revealed ? (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedText((prev) => {
                              const copy = { ...prev };
                              delete copy[entry.id];
                              return copy;
                            })
                          }
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/12 bg-[#161F2D] px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:bg-[#1E2A3C]"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Lock
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setUnlockingId(isPrompting ? null : entry.id);
                            setUnlockPass('');
                            setUnlockError(null);
                          }}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/12 bg-[#161F2D] px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:bg-[#1E2A3C]"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          Unlock
                        </button>
                      )}

                      <button
                        type="button"
                        aria-label={`Delete '${entry.label}'`}
                        onClick={() => onDeleteEntry(entry.id)}
                        className="rounded-lg p-2 text-[#94A3B8] hover:bg-white/5 hover:text-[#FCA5A5]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {revealed && (
                    <div className="rounded-xl border border-[#38BDF8]/30 bg-[#0B111A] p-4 text-sm leading-relaxed text-[#E2E8F0]">
                      {revealed}
                    </div>
                  )}

                  {isPrompting && !revealed && (
                    <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
                      <label htmlFor={`unlock-${entry.id}`} className="sr-only">
                        Passphrase for {entry.label}
                      </label>
                      <input
                        id={`unlock-${entry.id}`}
                        type="password"
                        value={unlockPass}
                        onChange={(e) => setUnlockPass(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleUnlock(entry);
                        }}
                        placeholder="Enter passphrase to decrypt"
                        className="flex-1 rounded-lg border border-white/12 bg-[#0B0F16] px-3.5 py-2 text-sm text-white placeholder-[#64748B]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleUnlock(entry)}
                        className="whitespace-nowrap rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#06111B] hover:bg-[#7DD3FC]"
                      >
                        Decrypt
                      </button>
                    </div>
                  )}
                  {isPrompting && unlockError && (
                    <p role="alert" className="text-xs text-[#FCA5A5]">
                      {unlockError}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
