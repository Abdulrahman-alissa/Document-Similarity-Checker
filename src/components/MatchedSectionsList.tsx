import React from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import type { MatchedSection } from "@/types/similarity";

interface MatchedSectionsListProps {
  sections: MatchedSection[];
  hoveredMatch: string | null;
  onHoverMatch: (id: string | null) => void;
}

const MatchedSectionsList: React.FC<MatchedSectionsListProps> = ({
  sections,
  hoveredMatch,
  onHoverMatch,
}) => {
  return (
    <div>
      <h3 className="text-xs font-bold mb-4 text-muted-foreground uppercase tracking-[0.15em]">
        Matched Sections ({sections.length})
      </h3>
      <Accordion type="multiple" className="space-y-3">
        {sections.map((section, i) => (
          <AccordionItem
            key={section.id}
            value={section.id}
            className={`glass-card rounded-2xl px-4 transition-all duration-300 ${
              hoveredMatch === section.id ? "ring-2 ring-primary shadow-lg shadow-primary/10" : ""
            }`}
            onMouseEnter={() => onHoverMatch(section.id)}
            onMouseLeave={() => onHoverMatch(null)}
          >
            <AccordionTrigger className="py-3.5 hover:no-underline">
              <div className="flex items-center gap-3 w-full">
                <span className="text-xs font-mono text-muted-foreground/50 w-7 font-bold">
                  #{i + 1}
                </span>
                <Badge
                  variant={section.type === "exact" ? "default" : "secondary"}
                  className="text-[10px] rounded-lg px-2.5 py-0.5 font-bold uppercase tracking-wider"
                >
                  {section.type === "exact" ? "Exact" : "Paraphrase"}
                </Badge>
                <span className="text-sm font-bold">
                  {Math.round(section.similarity * 100)}% match
                </span>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="grid grid-cols-2 gap-4 pb-3">
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">Document A</p>
                  <p className="text-xs bg-highlight-match/20 p-3 rounded-xl font-mono leading-relaxed border border-highlight-match/30">
                    {section.textA.slice(0, 200)}
                    {section.textA.length > 200 ? "…" : ""}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">Document B</p>
                  <p className="text-xs bg-highlight-match/20 p-3 rounded-xl font-mono leading-relaxed border border-highlight-match/30">
                    {section.textB.slice(0, 200)}
                    {section.textB.length > 200 ? "…" : ""}
                  </p>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
};

export default MatchedSectionsList;
