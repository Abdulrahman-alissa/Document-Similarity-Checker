import React from "react";
import type { MatchedSection } from "@/types/similarity";

interface HighlightedTextProps {
  text: string;
  matches: MatchedSection[];
  side: "A" | "B";
  hoveredMatch: string | null;
  onHoverMatch: (id: string | null) => void;
}

const HighlightedText: React.FC<HighlightedTextProps> = ({
  text,
  matches,
  side,
  hoveredMatch,
  onHoverMatch,
}) => {
  const ranges = matches
    .map((m) => ({
      start: side === "A" ? m.startA : m.startB,
      end: side === "A" ? m.endA : m.endB,
      id: m.id,
      type: m.type,
    }))
    .sort((a, b) => a.start - b.start);

  const segments: React.ReactNode[] = [];
  let lastEnd = 0;

  for (const range of ranges) {
    if (range.start > lastEnd) {
      segments.push(
        <span key={`gap-${lastEnd}`} className="text-foreground/80">{text.slice(lastEnd, range.start)}</span>
      );
    }
    const isHovered = hoveredMatch === range.id;
    segments.push(
      <mark
        key={range.id}
        className={`rounded-md px-0.5 py-[1px] cursor-pointer transition-all duration-200 ${
          range.type === "exact"
            ? "bg-highlight-match"
            : "bg-highlight-paraphrase"
        } ${isHovered ? "ring-2 ring-primary ring-offset-1 ring-offset-card scale-[1.01] shadow-md" : "hover:brightness-110"}`}
        onMouseEnter={() => onHoverMatch(range.id)}
        onMouseLeave={() => onHoverMatch(null)}
      >
        {text.slice(range.start, range.end)}
      </mark>
    );
    lastEnd = Math.max(lastEnd, range.end);
  }

  if (lastEnd < text.length) {
    segments.push(<span key="tail" className="text-foreground/80">{text.slice(lastEnd)}</span>);
  }

  return (
    <div className="whitespace-pre-wrap text-sm leading-[1.8] font-mono break-words selection:bg-primary/20">
      {segments}
    </div>
  );
};

export default HighlightedText;
