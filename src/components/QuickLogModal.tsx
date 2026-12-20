import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { WorkspaceView } from '../types/os';

interface QuickLogModalProps {
  open: boolean;
  onClose: () => void;
  onQuickTask: (title: string) => void;
  onQuickDream: (notes: string) => void;
  onNavigate: (view: WorkspaceView) => void;
}

export function QuickLogModal({
  open,
  onClose,
  onQuickTask,
  onQuickDream,
  onNavigate,
}: QuickLogModalProps) {
  const [mode, setMode] = useState<'task' | 'dream'>('task');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) {
      setError('Enter a short note before saving.');
      return;
    }

    if (mode === 'task') {
      onQuickTask(clean);
      onNavigate('mind');
    } else {
      onQuickDream(clean);
      onNavigate('dreams');
    }
    setText('');
    setError(null);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070B]/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-log-heading"
    >
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-white/12 bg-[#101620] p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="quick-log-heading" className="font-display text-lg font-semibold text-white">
            Quick Log
          </h2>
          <button
            type="button"
            aria-label="Close Quick Log"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="inline-flex rounded-lg border border-white/10 bg-[#0B0F16] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('task');
              setError(null);
            }}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
              mode === 'task' ? 'bg-[#38BDF8] text-[#06111B]' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Focus Task
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('dream');
              setError(null);
            }}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
              mode === 'dream' ? 'bg-[#38BDF8] text-[#06111B]' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Dream Note
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="quick-log-text" className="sr-only">
              {mode === 'task' ? 'Task title' : 'Dream recollection'}
            </label>
            <textarea
              id="quick-log-text"
              autoFocus
              rows={3}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                mode === 'task'
                  ? 'Draft project outline before evening...'
                  : 'Briefly capture the scene, lighting, or feeling before it fades...'
              }
              className="w-full rounded-lg border border-white/10 bg-[#0B0F16] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder-[#64748B]"
            />
          </div>

          {error && <p role="alert" className="text-xs text-[#FCA5A5]">{error}</p>}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/12 px-4 py-2 text-sm text-[#CBD5E1] hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#06111B] hover:bg-[#7DD3FC]"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
