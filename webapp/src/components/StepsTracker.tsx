import { type FormEvent, useState } from "react";
import type { StepItem } from "../dashboardData";

interface Props {
  goalId: string;
  steps: StepItem[];
  onAddStep: (title: string) => void;
  onToggleStep: (stepId: string) => void;
  onRemoveStep: (stepId: string) => void;
}

export function StepsTracker({ goalId, steps, onAddStep, onToggleStep, onRemoveStep }: Props) {
  const [stepTitle, setStepTitle] = useState("");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = stepTitle.trim();
    if (!trimmed) return;
    onAddStep(trimmed);
    setStepTitle("");
  }

  return (
    <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <label htmlFor={`new-step-${goalId}`} className="sr-only">
          Add milestone step
        </label>
        <input
          id={`new-step-${goalId}`}
          type="text"
          value={stepTitle}
          onChange={(e) => setStepTitle(e.target.value)}
          placeholder="Add a step or milestone..."
          className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink placeholder:text-stone-400"
        />
        <button
          type="submit"
          disabled={!stepTitle.trim()}
          className="shrink-0 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
        >
          Add step
        </button>
      </form>

      {steps.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-bg/60 p-5 text-center">
          <p className="text-sm font-medium text-stone-700">No milestones yet.</p>
          <p className="mt-1 text-xs text-stone-500">Add your first step above to build your checklist.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {steps.map((step) => (
            <li
              key={step.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-bg/50 px-3 py-2.5"
            >
              <button
                type="button"
                onClick={() => onToggleStep(step.id)}
                aria-pressed={step.done}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span
                  aria-hidden="true"
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                    step.done ? "border-done bg-done text-white" : "border-stone-300 bg-white text-transparent"
                  }`}
                >
                  ✓
                </span>
                <span className={`truncate text-sm font-medium ${step.done ? "text-stone-500 line-through" : "text-ink"}`}>
                  {step.title}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onRemoveStep(step.id)}
                aria-label={`Remove step ${step.title}`}
                className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-stone-500 hover:bg-stone-200/70 hover:text-ink"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
