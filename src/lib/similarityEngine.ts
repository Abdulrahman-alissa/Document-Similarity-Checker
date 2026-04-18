import { supabase } from "@/integrations/supabase/client";
import type { SimilarityResult } from "@/types/similarity";

export async function compareDocuments(textA: string, textB: string): Promise<SimilarityResult> {
  const { data, error } = await supabase.functions.invoke("compare-documents", {
    body: { textA, textB },
  });

  if (error) {
    throw new Error(error.message || "Comparison failed");
  }

  if (!data || data.error) {
    throw new Error(data?.error || "Empty response from comparison engine");
  }

  // Ensure required fields exist with defaults
  return {
    overallScore: data.overallScore ?? 0,
    matchedSections: data.matchedSections ?? [],
    summary: data.summary ?? {
      wordCountA: 0,
      wordCountB: 0,
      uniquePhrasesA: 0,
      uniquePhrasesB: 0,
      sharedPhrases: 0,
      matchingBlocks: 0,
    },
    algorithm: data.algorithm,
  } as SimilarityResult;
}
