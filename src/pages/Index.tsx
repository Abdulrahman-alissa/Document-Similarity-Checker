import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, ScanSearch, Sparkles, ArrowRight, Shield, BarChart3, FileText } from "lucide-react";
import DocumentPanel from "@/components/DocumentPanel";
import ResultsView from "@/components/ResultsView";
import { toast } from "@/hooks/use-toast";
import { compareDocuments } from "@/lib/similarityEngine";
import type { SimilarityResult } from "@/types/similarity";

const Index = () => {
  const [textA, setTextA] = useState("");
  const [textB, setTextB] = useState("");
  const [fileNameA, setFileNameA] = useState<string>();
  const [fileNameB, setFileNameB] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SimilarityResult | null>(null);

  const canCompare = textA.trim().length > 0 && textB.trim().length > 0 && !textA.startsWith("__FILE_BASE64__") && !textB.startsWith("__FILE_BASE64__");

  const handleCompare = async () => {
    if (!canCompare) return;
    setLoading(true);
    try {
      const res = await compareDocuments(textA, textB);
      setResult(res);
    } catch (err: any) {
      console.error("Comparison error:", err);
      toast({
        title: "Comparison failed",
        description: err.message || "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <ResultsView
        result={result}
        textA={textA}
        textB={textB}
        onBack={() => setResult(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <header className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 mesh-gradient" />
        <div className="absolute inset-0 dot-pattern opacity-40" />
        
        {/* Floating orbs */}
        <div className="absolute top-20 left-[15%] w-72 h-72 rounded-full bg-primary/8 blur-[100px] animate-pulse" />
        <div className="absolute top-10 right-[10%] w-96 h-96 rounded-full bg-accent/6 blur-[120px] animate-pulse" style={{ animationDelay: '1s' }} />
        
        <div className="container max-w-6xl mx-auto px-4 py-20 text-center relative z-10">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-5 py-2 rounded-full text-xs font-semibold mb-8 border border-primary/20 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5" />
            CSC310 Algorithms and data Structures
            <ArrowRight className="h-3 w-3 opacity-60" />
          </div>
          
          <h1 className="text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight mb-6 leading-[1.1]">
            <span className="gradient-text">Document</span>
            <br />
            <span className="gradient-text-primary">Similarity Checker</span>
          </h1>
          
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg md:text-xl leading-relaxed font-light">
            Compare documents side-by-side with real-time analysis. Get detailed 
            similarity scores, highlighted matches, and exportable PDF reports.
          </p>
        </div>
      </header>

      {/* Upload panels */}
      <main className="container max-w-6xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
          <DocumentPanel
            label="Document A"
            text={textA}
            onTextChange={setTextA}
            fileName={fileNameA}
            onFileNameChange={setFileNameA}
          />
          <DocumentPanel
            label="Document B"
            text={textB}
            onTextChange={setTextB}
            fileName={fileNameB}
            onFileNameChange={setFileNameB}
          />
        </div>

        <div className="flex justify-center">
          <Button
            size="lg"
            onClick={handleCompare}
            disabled={!canCompare || loading}
            className="px-14 py-7 text-base gap-3 rounded-2xl glow-primary hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 font-semibold"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Analyzing…
              </>
            ) : (
              <>
                <ScanSearch className="h-5 w-5" />
                Compare Documents
              </>
            )}
          </Button>
        </div>
      </main>
    </div>
  );
};

export default Index;
