import React from 'react';
import { Check } from 'lucide-react';

export interface StepDefinition {
  key: string;
  label: string;
  shortLabel?: string;
}

interface FormStepperProps {
  steps: StepDefinition[];
  currentStep: number;
  onStepSelect?: (index: number) => void;
  allowFreeNavigation?: boolean;
}

export function FormStepper({
  steps,
  currentStep,
  onStepSelect,
  allowFreeNavigation = false,
}: FormStepperProps) {
  const activeStep = steps[currentStep] || steps[0];
  const progressPct = Math.round(((currentStep + 1) / Math.max(steps.length, 1)) * 100);

  return (
    <div className="space-y-2.5">
      {/* Compact mobile summary + progress bar */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-slate-900 truncate">
          الخطوة {currentStep + 1} من {steps.length}: {activeStep?.label}
        </span>
        <span className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0">
          {progressPct}%
        </span>
      </div>

      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full bg-slate-900 transition-all duration-300 rounded-full"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Scrollable step pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {steps.map((step, idx) => {
          const isCurrent = idx === currentStep;
          const isCompleted = idx < currentStep;
          const clickable = Boolean(onStepSelect && (allowFreeNavigation || idx <= currentStep));

          return (
            <button
              key={step.key}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onStepSelect?.(idx)}
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-xl text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 ${
                isCurrent
                  ? 'bg-slate-900 text-white border-slate-900'
                  : isCompleted
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : allowFreeNavigation
                  ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  : 'bg-slate-50 text-slate-400 border-slate-200/70 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-md text-[10px] font-extrabold flex items-center justify-center tabular-nums ${
                  isCurrent
                    ? 'bg-white text-slate-900'
                    : isCompleted
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {isCompleted ? <Check className="w-2.5 h-2.5" /> : idx + 1}
              </span>
              <span>{step.shortLabel || step.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
