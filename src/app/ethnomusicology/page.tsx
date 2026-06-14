'use client';

import React, { useState, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import { analyzeMicrotonal, MicrotonalAnalysisResult, PitchHistogramData } from '@/lib/microtonal-analysis';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Globe, Music } from 'lucide-react';
import { AnalysisWorkflowLayout } from '@/components/shared';

export default function EthnomusicologyPage() {
  const { toast } = useToast();
  const [files, setFiles] = useState<File[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<MicrotonalAnalysisResult | null>(null);

  const handleFilesChange = useCallback((newFiles: File[]) => {
    setFiles(newFiles);
    setResult(null);

    if (newFiles.length > 0) {
      toast({
        title: 'File loaded',
        description: `${newFiles[0].name} ready for analysis`,
      });
    }
  }, [toast]);

  const handleAnalyze = useCallback(async () => {
    if (files.length === 0) return;

    setIsAnalyzing(true);
    setProgress(0);

    try {
      const file = files[0];
      const { decodeAudioFile } = await import('@/services/audio-engine');
      const audioBuffer = await decodeAudioFile(file);

      const analysisResult = await analyzeMicrotonal(audioBuffer, {
        onProgress: setProgress,
      });

      setResult(analysisResult);

      toast({
        title: 'Analysis complete',
        description: `Found ${analysisResult.totalNotes} pitch events with ${analysisResult.microtonalContent.toFixed(1)}% microtonal content`,
      });
    } catch (error) {
      console.error('Analysis failed:', error);
      toast({
        title: 'Analysis failed',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    } finally {
      setIsAnalyzing(false);
    }
  }, [files, toast]);

  // Simple bar chart for histogram
  const renderHistogram = (histogram: PitchHistogramData[]) => {
    const maxCount = Math.max(...histogram.map(p => p.count));
    const buckets: Map<string, { total: number; avgCents: number }> = new Map();

    // Group by note name (octave-agnostic)
    for (const pitch of histogram) {
      const baseNote = pitch.noteName.replace(/\d+/, '');
      const existing = buckets.get(baseNote);
      if (existing) {
        existing.total += pitch.count;
        existing.avgCents = (existing.avgCents + pitch.cents) / 2;
      } else {
        buckets.set(baseNote, { total: pitch.count, avgCents: pitch.cents });
      }
    }

    const sortedBuckets = Array.from(buckets.entries()).sort((a, b) => {
      const order = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
      return order.indexOf(a[0]) - order.indexOf(b[0]);
    });

    const maxBucket = Math.max(...sortedBuckets.map(([, v]) => v.total));

    return (
      <div className="flex items-end gap-1 h-48">
        {sortedBuckets.map(([note, data]) => {
          const height = maxBucket > 0 ? (data.total / maxBucket) * 100 : 0;
          const isMicrotonal = Math.abs(data.avgCents) > 10;

          return (
            <div key={note} className="flex-1 flex flex-col items-center gap-1">
              <div
                className={`w-full rounded-t transition-all ${
                  isMicrotonal
                    ? 'bg-gradient-to-t from-amber-500 to-amber-400'
                    : 'bg-gradient-to-t from-primary to-primary/60'
                }`}
                style={{ height: `${height}%`, minHeight: height > 0 ? '4px' : '0' }}
                title={`${note}: ${data.total} occurrences, ${data.avgCents.toFixed(1)} cents deviation`}
              />
              <span className="text-xs text-muted-foreground">{note}</span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <AnalysisWorkflowLayout
      icon={<Globe className="h-6 w-6 text-white" />}
      title="Ethnomusicology"
      description="Microtonal analysis & cultural scale detection"
      badge="Research Tool"
      color="violet"
      files={files}
      onFilesChange={handleFilesChange}
      onAnalyze={handleAnalyze}
      isAnalyzing={isAnalyzing}
      progress={progress}
      analyzeLabel="Analyze Microtones"
      infoTitle="About Microtonal Analysis"
      infoText="Detects pitches that deviate from Western 12-TET tuning. Useful for analyzing non-Western music, field recordings, and traditional scales."
      resultsTitle="Analysis Results"
      resultsDescription="Pitch histogram and scale detection"
      emptyResultsIcon={Music}
      emptyResultsTitle="Upload and analyze audio to see results"
      hasResults={result !== null}
    >
      <Tabs defaultValue="histogram" className="space-y-4">
        <TabsList>
          <TabsTrigger value="histogram">Pitch Histogram</TabsTrigger>
          <TabsTrigger value="scale">Scale Detection</TabsTrigger>
          <TabsTrigger value="stats">Statistics</TabsTrigger>
        </TabsList>

        <TabsContent value="histogram" className="space-y-4">
          <div className="p-4 bg-muted/50 rounded-lg">
            {result && renderHistogram(result.pitchHistogram)}
          </div>
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-primary" />
              <span>Standard tuning</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-amber-500" />
              <span>Microtonal (&gt;10 cents deviation)</span>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="scale" className="space-y-4">
          {result?.scaleAnalysis ? (
            <div className="space-y-4">
              <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
                <h4 className="font-medium text-green-500">
                  Detected: {result.scaleAnalysis.detectedScale}
                </h4>
                <p className="text-sm text-muted-foreground mt-1">
                  Confidence: {(result.scaleAnalysis.confidence * 100).toFixed(0)}%
                </p>
                {result.scaleAnalysis.culturalContext && (
                  <p className="text-sm text-muted-foreground mt-2">
                    Context: {result.scaleAnalysis.culturalContext}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 bg-muted rounded-lg text-center">
              <p className="text-muted-foreground">
                No matching scale pattern detected.
                This may indicate a unique tuning system.
              </p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="stats" className="space-y-4">
          {result && (
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Total Pitches</p>
                <p className="text-2xl font-bold">{result.totalNotes}</p>
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Microtonal Content</p>
                <p className="text-2xl font-bold">{result.microtonalContent.toFixed(1)}%</p>
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Avg. Cents Deviation</p>
                <p className="text-2xl font-bold">{result.averageCentsDeviation.toFixed(1)}</p>
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Unique Pitches</p>
                <p className="text-2xl font-bold">{result.pitchHistogram.length}</p>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </AnalysisWorkflowLayout>
  );
}
