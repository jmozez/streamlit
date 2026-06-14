'use client';

import React from 'react';
import { Layers, Upload, Info, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AudioFileUpload } from '@/components/audio-file-upload';
import { FileSelectorDialog } from '@/components/file-selector-dialog';
import { AnalysisProgress } from './analysis-progress';

interface FileInputSectionProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  progress: number;
  maxFiles?: number;
  analyzeLabel?: string;
  analyzeIcon?: React.ElementType;
  infoText?: string;
  infoTitle?: string;
}

export function FileInputSection({
  files,
  onFilesChange,
  onAnalyze,
  isAnalyzing,
  progress,
  maxFiles = 1,
  analyzeLabel = 'Analyze',
  analyzeIcon: AnalyzeIcon = Sparkles,
  infoText,
  infoTitle,
}: FileInputSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="h-5 w-5" />
          Audio Input
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <AudioFileUpload
          files={files}
          onFilesChange={onFilesChange}
          maxFiles={maxFiles}
        />

        <div className="flex items-center gap-3">
          <div className="flex-1 border-t border-border" />
          <span className="text-xs text-muted-foreground">OR</span>
          <div className="flex-1 border-t border-border" />
        </div>

        <FileSelectorDialog
          onFilesSelected={onFilesChange}
          trigger={
            <Button variant="outline" className="w-full" type="button">
              <Layers className="h-4 w-4 mr-2" />
              Select from Library
            </Button>
          }
        />

        {files.length > 0 && (
          <div className="px-3 py-2 rounded-lg bg-muted text-sm text-muted-foreground truncate">
            {files.length === 1
              ? files[0].name
              : `${files.length} files selected`}
          </div>
        )}

        <Button
          className="w-full"
          onClick={onAnalyze}
          disabled={files.length === 0 || isAnalyzing}
        >
          <AnalyzeIcon className="h-4 w-4 mr-2" />
          {analyzeLabel}
        </Button>

        {isAnalyzing && (
          <AnalysisProgress progress={progress} />
        )}

        {infoText && (
          <div className="flex gap-3 p-3 rounded-lg bg-blue-500/10 text-blue-500">
            <Info className="h-4 w-4 mt-0.5 shrink-0" />
            <div className="text-sm space-y-0.5">
              {infoTitle && <p className="font-medium">{infoTitle}</p>}
              <p className="text-blue-500/80">{infoText}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
