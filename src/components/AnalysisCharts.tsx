import React from "react";
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts";
import type { SimilarityResult } from "@/types/similarity";

interface AnalysisChartsProps {
  result: SimilarityResult;
  textA: string;
  textB: string;
}

const COLORS = {
  exact: "hsl(48, 96%, 53%)",
  paraphrase: "hsl(25, 95%, 53%)",
  unique: "hsl(228, 15%, 70%)",
  docA: "hsl(258, 90%, 62%)",
  docB: "hsl(174, 72%, 40%)",
};

const AnalysisCharts: React.FC<AnalysisChartsProps> = ({ result, textA, textB }) => {
  // Safely access matchedSections (default to empty array)
  const matchedSections = result?.matchedSections ?? [];
  const exactCount = matchedSections.filter(s => s.type === "exact").length;
  const paraCount = matchedSections.filter(s => s.type === "paraphrase").length;

  const matchedCharsA = matchedSections.reduce((s, m) => s + (m.endA - m.startA), 0);
  const uniqueCharsA = textA.length - matchedCharsA;
  const pieData = [
    { name: "Exact Matches", value: exactCount, color: COLORS.exact },
    { name: "Paraphrases", value: paraCount, color: COLORS.paraphrase },
    { name: "Unique Content", value: Math.max(1, Math.round((uniqueCharsA / Math.max(textA.length, 1)) * 100)), color: COLORS.unique },
  ].filter(d => d.value > 0);

  const barData = [
    { name: "Words", docA: result.summary?.wordCountA ?? 0, docB: result.summary?.wordCountB ?? 0 },
    { name: "Unique Phrases", docA: result.summary?.uniquePhrasesA ?? 0, docB: result.summary?.uniquePhrasesB ?? 0 },
    { name: "Shared", docA: result.summary?.sharedPhrases ?? 0, docB: result.summary?.sharedPhrases ?? 0 },
  ];

  const GRID = 10;
  const heatmapData: { row: number; col: number; intensity: number }[] = [];
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const aStart = (r / GRID) * textA.length;
      const aEnd = ((r + 1) / GRID) * textA.length;
      const bStart = (c / GRID) * textB.length;
      const bEnd = ((c + 1) / GRID) * textB.length;
      let intensity = 0;
      for (const m of matchedSections) {
        const overlapA = Math.max(0, Math.min(m.endA, aEnd) - Math.max(m.startA, aStart));
        const overlapB = Math.max(0, Math.min(m.endB, bEnd) - Math.max(m.startB, bStart));
        if (overlapA > 0 && overlapB > 0) {
          intensity += (overlapA + overlapB) / ((aEnd - aStart) + (bEnd - bStart));
        }
      }
      heatmapData.push({ row: r, col: c, intensity: Math.min(intensity, 1) });
    }
  }

  const tooltipStyle = {
    background: "hsl(var(--card))",
    border: "1px solid hsl(var(--border))",
    borderRadius: "12px",
    fontSize: "12px",
    boxShadow: "0 8px 32px -4px hsla(0, 0%, 0%, 0.12)",
  };

  // Safely access algorithm data with fallbacks
  const algorithm = result?.algorithm;
  const hasAlgorithm = algorithm != null;

  // Default weights (dynamic weights from backend, but if missing use 0.35,0.35,0.30)
  const weights = algorithm?.weights ?? { tfidf: 0.35, graph: 0.35, jaccard: 0.30 };
  const tfidfScore = algorithm?.tfidfScore ?? 0;
  const graphScore = algorithm?.graphScore ?? 0;
  const jaccardScore = algorithm?.jaccardScore ?? 0;
  const hybridScore = algorithm?.hybridScore ?? 0;
  const label = algorithm?.label ?? "Low similarity";

  const algoData = hasAlgorithm ? [
    { name: "TF-IDF Cosine", score: Math.round(tfidfScore * 100), weight: Math.round((weights.tfidf ?? 0.35) * 100) },
    { name: "WL Graph", score: Math.round(graphScore * 100), weight: Math.round((weights.graph ?? 0.35) * 100) },
    { name: "MinHash Jaccard", score: Math.round(jaccardScore * 100), weight: Math.round((weights.jaccard ?? 0.30) * 100) },
  ] : null;

  return (
    <div className="space-y-6">
      {/* Algorithm breakdown - only show if algorithm exists */}
      {hasAlgorithm && (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-6 pt-6 pb-2">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-[0.15em]">
              Algorithm Breakdown — {label}
            </h3>
            <p className="text-xs text-muted-foreground/70 mt-1">
              Hybrid Score: {(hybridScore * 100).toFixed(1)}% (TF-IDF α={weights.tfidf} + Graph β={weights.graph} + Jaccard γ={weights.jaccard})
            </p>
          </div>
          <div className="px-6 pb-6">
            <div className="grid grid-cols-3 gap-4 mt-4">
              {algoData!.map(d => (
                <div key={d.name} className="text-center p-4 rounded-xl bg-secondary/40">
                  <p className="text-2xl font-extrabold tracking-tight">{d.score}%</p>
                  <p className="text-xs font-semibold text-foreground/80 mt-1">{d.name}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Weight: {d.weight}%</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pie Chart */}
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-6 pt-6 pb-2">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-[0.15em]">
              Content Breakdown
            </h3>
          </div>
          <div className="px-6 pb-6">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={4}
                  dataKey="value"
                  strokeWidth={0}
                >
                  {pieData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Legend
                  formatter={(value) => <span className="text-xs font-medium text-foreground">{value}</span>}
                />
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bar Chart */}
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-6 pt-6 pb-2">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-[0.15em]">
              Document Comparison
            </h3>
          </div>
          <div className="px-6 pb-6">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={barData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="docA" name="Doc A" fill={COLORS.docA} radius={[6, 6, 0, 0]} />
                <Bar dataKey="docB" name="Doc B" fill={COLORS.docB} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Heatmap */}
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-6 pt-6 pb-2">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-[0.15em]">
              Similarity Heatmap
            </h3>
          </div>
          <div className="px-6 pb-6 flex flex-col items-center">
            <div className="relative mt-2">
              <div className="text-[10px] font-semibold text-muted-foreground/60 mb-2 text-center uppercase tracking-wider">Document B →</div>
              <div className="flex items-start gap-2">
                <div className="text-[10px] font-semibold text-muted-foreground/60 flex items-center mr-0.5 uppercase tracking-wider" style={{ writingMode: "vertical-lr", transform: "rotate(180deg)" }}>
                  Document A →
                </div>
                <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${GRID}, 1fr)` }}>
                  {heatmapData.map((cell, i) => (
                    <div
                      key={i}
                      className="w-[20px] h-[20px] rounded-[4px] transition-all duration-200 hover:scale-125 hover:z-10 cursor-pointer"
                      style={{
                        backgroundColor: cell.intensity > 0
                          ? `hsla(0, 72%, 55%, ${0.12 + cell.intensity * 0.88})`
                          : "hsl(var(--secondary))",
                      }}
                      title={`Section ${cell.row + 1}×${cell.col + 1}: ${Math.round(cell.intensity * 100)}%`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-center gap-3 mt-4 text-[10px] text-muted-foreground/70 font-medium">
                <span className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded bg-secondary" /> None
                </span>
                <span className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded" style={{ backgroundColor: "hsla(0, 72%, 55%, 0.4)" }} /> Partial
                </span>
                <span className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded" style={{ backgroundColor: "hsla(0, 72%, 55%, 1)" }} /> High
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalysisCharts;
