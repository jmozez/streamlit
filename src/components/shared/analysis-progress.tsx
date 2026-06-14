'use client';

import { Progress } from '@/components/ui/progress';

interface AnalysisProgressProps {
  progress: number;
  message?: string;
  label?: string;
}

export function AnalysisProgress({
  progress,
  message,
  label = 'Analyzing...',
}: AnalysisProgressProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span>{label}</span>
        <span>{Math.round(progress)}%</span>
      </div>
      <Progress value={progress} />
      {message && (
        <p className="text-xs text-center text-muted-foreground">{message}</p>
      )}
    </div>
  );
}
