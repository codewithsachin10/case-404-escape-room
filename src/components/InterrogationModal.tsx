import React, { useState } from 'react';
import { CheckCircle2, ShieldQuestion, XCircle } from 'lucide-react';
import type { ExhibitDefinition } from '../engine/exhibits.js';

interface InterrogationModalProps {
  exhibit: ExhibitDefinition | null;
  onPass: () => Promise<void>;
  onWrongAttempt: (chosenOption: string) => void;
  onCancel: () => void;
}

export function InterrogationModal({
  exhibit,
  onPass,
  onWrongAttempt,
  onCancel,
}: InterrogationModalProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!exhibit) return null;

  const { interrogation } = exhibit;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selected === null) return;

    if (selected === interrogation.correctIndex) {
      setSubmitting(true);
      try {
        await onPass();
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setFeedback('Not quite — inspect your fix again and select why it worked (logged for mentor review).');
    onWrongAttempt(interrogation.options[selected] || 'Wrong option');
  };

  return (
    <div className="drawer-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-xs">
      <div className="stamp-enter w-full max-w-lg rounded-2xl border border-amber-500/50 bg-[#141923] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <ShieldQuestion className="h-5 w-5 text-amber-400" />
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-400">
                RULE 4.5 · CASE REPORT VERIFICATION
              </div>
              <h2 className="font-dossier text-xl text-[#F3E8D2]">
                {exhibit.codeName} FIX CONFIRMED — EXPLAIN WHY
              </h2>
            </div>
          </div>
          <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300">
            LETTER [{exhibit.letter}]
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm font-medium text-slate-100">
            {interrogation.question}
          </p>

          <div className="space-y-2">
            {interrogation.options.map((opt, idx) => (
              <label
                key={opt}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs leading-relaxed transition-colors ${
                  selected === idx
                    ? 'border-amber-400 bg-amber-500/15 text-white'
                    : 'border-slate-800 bg-[#0B0E14] text-slate-300 hover:border-slate-600'
                }`}
              >
                <input
                  type="radio"
                  name="interrogation"
                  checked={selected === idx}
                  onChange={() => {
                    setSelected(idx);
                    setFeedback(null);
                  }}
                  className="mt-0.5 accent-amber-400"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>

          {feedback && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/50 bg-red-950/40 px-3 py-2 text-xs text-red-200">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{feedback}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="btn-press rounded-lg border border-slate-700 px-4 py-2 font-mono text-xs text-slate-400 hover:text-slate-200"
            >
              Back to Code
            </button>
            <button
              type="submit"
              disabled={selected === null || submitting}
              className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {submitting ? 'STAMPING...' : `CLAIM SOLVED & LETTER [${exhibit.letter}]`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
