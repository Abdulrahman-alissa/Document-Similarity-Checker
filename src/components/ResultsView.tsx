import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft, Download, FileText, Hash, Layers, Type,
  BarChart3, FileDown, Highlighter, Sparkles,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import SimilarityGauge from "./SimilarityGauge";
import HighlightedText from "./HighlightedText";
import MatchedSectionsList from "./MatchedSectionsList";
import AnalysisCharts from "./AnalysisCharts";
import { exportDetailedReport, exportStatisticsReport, exportHighlightedDocument } from "@/lib/pdfExport";
import type { SimilarityResult } from "@/types/similarity";

interface ResultsViewProps {
  result: SimilarityResult;
  textA: string;
  textB: string;
  onBack: () => void;
}

const ResultsView: React.FC<ResultsViewProps> = ({ result, textA, textB, onBack }) => {
  const [hoveredMatch, setHoveredMatch] = useState<string | null>(null);

  const summary = result.summary ?? {
    wordCountA: 0,
    wordCountB: 0,
    uniquePhrasesA: 0,
    uniquePhrasesB: 0,
    sharedPhrases: 0,
    matchingBlocks: 0,
  };

  const stats = [
    { icon: Type, label: "Words (A)", value: summary.wordCountA, color: "from-primary/15 to-primary/5" },
    { icon: Type, label: "Words (B)", value: summary.wordCountB, color: "from-accent/15 to-accent/5" },
    { icon: Hash, label: "Shared Phrases", value: summary.sharedPhrases, color: "from-primary/10 to-accent/5" },
    { icon: Layers, label: "Match Blocks", value: summary.matchingBlocks, color: "from-destructive/10 to-destructive/5" },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/60 backdrop-blur-xl sticky top-0 z-10">
        <div className="container max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <Button variant="ghost" onClick={onBack} className="gap-2 rounded-xl hover:bg-secondary/80">
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h1 className="text-lg font-bold tracking-tight">Analysis Results</h1>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2 rounded-xl border-border/50">
                <Download className="h-4 w-4" /> Export PDF
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl">
              <DropdownMenuItem onClick={() => exportDetailedReport(result, textA, textB)} className="rounded-lg">
                <FileDown className="h-4 w-4 mr-2" />
                Detailed Report
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportStatisticsReport(result, textA, textB)} className="rounded-lg">
                <BarChart3 className="h-4 w-4 mr-2" />
                Statistics & Graphs
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportHighlightedDocument(result, textA, textB)} className="rounded-lg">
                <Highlighter className="h-4 w-4 mr-2" />
                Highlighted Documents
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main className="container max-w-7xl mx-auto px-4 py-10 space-y-10">
        {/* Score + Stats */}
        <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-10 items-center">
          <SimilarityGauge score={result.overallScore} />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {stats.map((s) => (
              <div key={s.label} className="glass-card rounded-2xl text-center p-5 group hover:scale-[1.02] transition-all duration-300">
                <div className={`inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br ${s.color} mb-3 group-hover:scale-110 transition-transform`}>
                  <s.icon className="h-4 w-4 text-foreground/70" />
                </div>
                <p className="text-3xl font-extrabold tracking-tight">{s.value.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground mt-1 font-medium">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="documents" className="w-full">
          <TabsList className="w-full max-w-lg mx-auto grid grid-cols-3 rounded-2xl bg-secondary/60 p-1.5 backdrop-blur-sm">
            <TabsTrigger value="documents" className="rounded-xl data-[state=active]:shadow-md transition-all">Documents</TabsTrigger>
            <TabsTrigger value="charts" className="rounded-xl data-[state=active]:shadow-md transition-all">Charts & Analysis</TabsTrigger>
            <TabsTrigger value="matches" className="rounded-xl data-[state=active]:shadow-md transition-all">Matches ({result.matchedSections.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="documents" className="mt-8">
            {/* Legend */}
            <div className="flex gap-5 text-xs mb-5">
              <span className="flex items-center gap-2 font-medium">
                <span className="w-4 h-4 rounded-md bg-highlight-match shadow-sm" /> Exact match
              </span>
              <span className="flex items-center gap-2 font-medium">
                <span className="w-4 h-4 rounded-md bg-highlight-paraphrase shadow-sm" /> Paraphrase
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[
                { label: "Document A", text: textA, side: "A" as const },
                { label: "Document B", text: textB, side: "B" as const },
              ].map(doc => (
                <div key={doc.side} className="glass-card rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-border/30 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary/70" />
                    <span className="text-sm font-bold">{doc.label}</span>
                  </div>
                  <div className="p-5 max-h-[500px] overflow-y-auto">
                    <HighlightedText
                      text={doc.text}
                      matches={result.matchedSections}
                      side={doc.side}
                      hoveredMatch={hoveredMatch}
                      onHoverMatch={setHoveredMatch}
                    />
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="charts" className="mt-8">
            <AnalysisCharts result={result} textA={textA} textB={textB} />
          </TabsContent>

          <TabsContent value="matches" className="mt-8">
            {result.matchedSections.length > 0 ? (
              <MatchedSectionsList
                sections={result.matchedSections}
                hoveredMatch={hoveredMatch}
                onHoverMatch={setHoveredMatch}
              />
            ) : (
              <div className="text-center py-16 text-muted-foreground">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-secondary/50 mb-4">
                  <Sparkles className="h-7 w-7 text-muted-foreground/40" />
                </div>
                <p className="text-lg font-semibold">No matching sections found</p>
                <p className="text-sm mt-2 text-muted-foreground/70">The documents appear to be completely unique.</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default ResultsView;
