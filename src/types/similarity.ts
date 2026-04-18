export interface MatchedSection {
  id: string;
  textA: string;
  textB: string;
  startA: number;
  endA: number;
  startB: number;
  endB: number;
  similarity: number;
  type: "exact" | "paraphrase";
}

export interface AlgorithmDetails {
  tfidfScore: number;
  graphScore: number;
  jaccardScore: number;
  hybridScore: number;
  label: string;
  weights: { tfidf: number; graph: number; jaccard: number };
}

export interface SimilarityResult {
  overallScore: number;
  matchedSections: MatchedSection[];
  summary: {
    wordCountA: number;
    wordCountB: number;
    uniquePhrasesA: number;
    uniquePhrasesB: number;
    sharedPhrases: number;
    matchingBlocks: number;
  };
  algorithm?: AlgorithmDetails;
}

export interface DocumentInput {
  text: string;
  fileName?: string;
  fileType?: string;
}
