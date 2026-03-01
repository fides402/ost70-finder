'use client';

import { useState } from 'react';
import { clsx } from 'clsx';

interface ProgressStep {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'complete' | 'error';
  message?: string;
}

interface ProgressTrackerProps {
  steps: ProgressStep[];
}

export function ProgressTracker({ steps }: ProgressTrackerProps) {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => (
          <div key={step.id} className="flex items-center flex-1">
            <div className="flex flex-col items-center">
              <div
                className={clsx(
                  'w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all',
                  step.status === 'complete' && 'bg-green-500 text-white',
                  step.status === 'active' && 'bg-blue-500 text-white animate-pulse',
                  step.status === 'error' && 'bg-red-500 text-white',
                  step.status === 'pending' && 'bg-gray-200 text-gray-500'
                )}
              >
                {step.status === 'complete' ? '✓' : step.status === 'error' ? '✗' : index + 1}
              </div>
              <span className="mt-2 text-xs font-medium text-gray-700">{step.label}</span>
              {step.message && (
                <span className="mt-1 text-xs text-gray-500 max-w-[80px] text-center">
                  {step.message}
                </span>
              )}
            </div>
            {index < steps.length - 1 && (
              <div
                className={clsx(
                  'flex-1 h-1 mx-2',
                  steps[index + 1].status === 'complete' || step.status === 'complete'
                    ? 'bg-green-500'
                    : 'bg-gray-200'
                )}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
