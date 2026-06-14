'use client';

import React from 'react';
import { Loader2, FileAudio, Layers, Sparkles, Info, Upload } from 'lucide-react';
import { AudioFileUpload } from '@/components/audio-file-upload';
import { FileSelectorDialog } from '@/components/file-selector-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

interface AnalysisWorkflowLayoutProps {
  // Header
  icon: React.ReactNode;
  title: string;
  description: string;
  badge?: string;
  color?: 'primary' | 'pink' | 'violet' | 'emerald' | 'amber' | 'blue';

  // File state
  files: File[];
  onFilesChange: (files: File[]) => void;

  // Analysis
  onAnalyze: () => void;
  isAnalyzing: boolean;
  progress: number;
  analyzeLabel?: string;

  // Info panel (shown in upload card)
  infoTitle?: string;
  infoText?: string;

  // Results panel
  resultsTitle: string;
  resultsDescription?: string;
  emptyResultsIcon: React.ElementType;
  emptyResultsTitle: string;
  emptyResultsDescription?: string;
  children?: React.ReactNode;
  hasResults: boolean;
}

export function AnalysisWorkflowLayout({
  icon,
  title,
  description,
  badge,
  color,
  files,
  onFilesChange,
  onAnalyze,
  isAnalyzing,
  progress,
  analyzeLabel,
  infoTitle,
  infoText,
  resultsTitle,
  resultsDescription,
  emptyResultsIcon,
  emptyResultsTitle,
  emptyResultsDescription,
  children,
  hasResults,
}: AnalysisWorkflowLayoutProps) {
  return (
    <div className="p-6 space-y-6">
      <PageHeader
        icon={icon}
        title={title}
        description={description}
        badge={badge}
        color={color}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Upload Card */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Audio Input
            </CardTitle>
            <CardDescription>
              Upload audio for {title.toLowerCase()} analysis
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <AudioFileUpload files={files} onFilesChange={onFilesChange} maxFiles={1} />

            {/* OR divider */}
            <div className="flex items-center gap-2">
              <div className="h-px bg-border flex-1" />
              <span className="text-xs text-muted-foreground">OR</span>
              <div className="h-px bg-border flex-1" />
            </div>

            <FileSelectorDialog
              onFilesSelected={onFilesChange}
              trigger={
                <Button variant="outline" className="w-full">
                  <Layers className="h-4 w-4 mr-2" />
                  Select from Library
                </Button>
              }
            />

            {files.length > 0 && (
              <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                <FileAudio className="h-5 w-5 text-primary flex-shrink-0" />
                <span className="text-sm truncate">{files[0].name}</span>
              </div>
            )}

            <Button
              onClick={onAnalyze}
              disabled={files.length === 0 || isAnalyzing}
              className="w-full"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  {analyzeLabel ?? 'Analyze'}
                </>
              )}
            </Button>

            {isAnalyzing && (
              <div className="space-y-2">
                <Progress value={progress} />
                <p className="text-xs text-center text-muted-foreground">
                  {progress.toFixed(0)}% complete
                </p>
              </div>
            )}

            {infoText && (
              <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                <div className="flex items-start gap-2">
                  <Info className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                  <div className="text-xs text-blue-500">
                    {infoTitle && <p className="font-medium">{infoTitle}</p>}
                    <p className="mt-1 opacity-80">{infoText}</p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Results Card */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{resultsTitle}</CardTitle>
            {resultsDescription && (
              <CardDescription>{resultsDescription}</CardDescription>
            )}
          </CardHeader>
          <CardContent>
            {!hasResults ? (
              <EmptyState
                icon={emptyResultsIcon}
                title={emptyResultsTitle}
                description={emptyResultsDescription}
              />
            ) : (
              children
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
