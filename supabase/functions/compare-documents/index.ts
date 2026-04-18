/**
 *  Document Similarity Detection (TypeScript)
 * ==========================================================================
 * CSC310 Algorithms and Data Structures  |  Dr. Mohamed Watfa
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ══════════════════════════════════════════════════════════════════════════════
//  CONSTANTS
// ══════════════════════════════════════════════════════════════════════════════

const VOCAB_SIZE  = 32768;
const FP_LEN      = 128;
const WL_DEPTH    = 4;
const ANCHOR_K    = 32;
const N_HASH      = 128;
const SMALL_BYTES = 65536;
const MH_PRIME    = 2305843009213693951n;

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 1 — HASHING PRIMITIVES (FNV‑1a 64‑bit)
// ══════════════════════════════════════════════════════════════════════════════

function fnv1a64(s: string): bigint {
  let h = 0xcbf29ce484222325n;
  const MASK = (1n << 64n) - 1n;
  for (let i = 0; i < s.length; i++) {
    h ^= BigInt(s.charCodeAt(i));
    h = (h * 0x100000001b3n) & MASK;
  }
  return h;
}

function hashToVocab(s: string): number {
  return Number(fnv1a64(s) % BigInt(VOCAB_SIZE));
}

function hashToMH(s: string): bigint {
  return fnv1a64(s) % MH_PRIME;
}

function hashToLabel(s: string): number {
  return Number(fnv1a64(s) % BigInt(Number.MAX_SAFE_INTEGER));
}

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 2 — OPEN‑ADDRESSING HASH TABLE (no Map/Set)
// ══════════════════════════════════════════════════════════════════════════════

const _HT_EMPTY   = -1;
const _HT_DELETED = -2;

class HashTable {
  private cap: number;
  private _keyHashes: Int32Array;
  private _vals: Float64Array;
  private _keys: string[];
  public size: number;

  constructor(capacity = 64) {
    this.cap = capacity;
    this._keyHashes = new Int32Array(capacity).fill(_HT_EMPTY);
    this._vals = new Float64Array(capacity).fill(_HT_EMPTY);
    this._keys = new Array(capacity).fill("");
    this.size = 0;
  }

  private _probe(
    key: string, cap: number,
    kh: Int32Array, vs: Float64Array, ks: string[]
  ): [number, boolean] {
    const h32 = Number(fnv1a64(key) & 0x7FFFFFFFn);
    const start = Number(fnv1a64(key) % BigInt(cap));
    for (let i = 0; i < cap; i++) {
      const s = (start + i * i) % cap;
      if (vs[s] === _HT_EMPTY) return [s, false];
      if (vs[s] !== _HT_DELETED && kh[s] === h32 && ks[s] === key) return [s, true];
    }
    return [0, false];
  }

  private _resize(): void {
    const oldCap = this.cap;
    const oldKH  = this._keyHashes;
    const oldV   = this._vals;
    const oldK   = this._keys;
    const newCap = oldCap * 2;
    const newKH  = new Int32Array(newCap).fill(_HT_EMPTY);
    const newV   = new Float64Array(newCap).fill(_HT_EMPTY);
    const newK   = new Array(newCap).fill("");
    for (let s = 0; s < oldCap; s++) {
      if (oldV[s] >= 0) {
        const [slot] = this._probe(oldK[s], newCap, newKH, newV, newK);
        newKH[slot] = oldKH[s];
        newV[slot]  = oldV[s];
        newK[slot]  = oldK[s];
      }
    }
    this.cap = newCap;
    this._keyHashes = newKH;
    this._vals = newV;
    this._keys = newK;
  }

  put(key: string, value: number): void {
    if (this.size / this.cap > 0.60) this._resize();
    const [slot, found] = this._probe(key, this.cap, this._keyHashes, this._vals, this._keys);
    this._keyHashes[slot] = Number(fnv1a64(key) & 0x7FFFFFFFn);
    this._vals[slot] = value;
    this._keys[slot] = key;
    if (!found) this.size++;
  }

  get(key: string, defaultVal = -1): number {
    const [slot, found] = this._probe(key, this.cap, this._keyHashes, this._vals, this._keys);
    return found ? this._vals[slot] : defaultVal;
  }

  increment(key: string): void {
    this.put(key, this.get(key, 0) + 1);
  }

  has(key: string): boolean {
    return this.get(key) !== -1;
  }

  entries(): Array<[string, number]> {
    const out: Array<[string, number]> = [];
    for (let s = 0; s < this.cap; s++) {
      if (this._vals[s] >= 0) out.push([this._keys[s], this._vals[s]]);
    }
    return out;
  }
}

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 3 — STOPWORDS & SYNONYMS
// ══════════════════════════════════════════════════════════════════════════════

const _STOPWORD_LIST = [
  "the","a","an","is","are","was","were","be","been","being","have","has",
  "had","do","does","did","will","would","could","should","may","might",
  "shall","to","of","in","for","on","with","at","by","from","as","this",
  "that","these","those","it","its","he","she","they","we","i","you",
  "and","or","but","not","no","so","if","then","than","when","where",
  "which","who","very","just","also","even","only","about","into","over",
  "after","before","between","through","during","against","within","without",
];

const _STOP_TABLE = new HashTable(256);
for (const w of _STOPWORD_LIST) _STOP_TABLE.put(w, 1);

function isStop(word: string): boolean {
  return _STOP_TABLE.get(word) === 1;
}

// Synonym normalisation (optional)
const _SYNONYMS: Array<[string, string]> = [
  ["temperatures","temperature"], ["causing","cause"], ["causes","cause"],
  ["caused","cause"], ["rising","rise"], ["rises","rise"], ["risen","rise"],
  ["warming","warm"], ["warmer","warm"], ["concerns","concern"],
  ["problems","problem"], ["issues","issue"], ["globally","global"],
  ["increases","increase"], ["increased","increase"], ["decreases","decrease"],
  ["decreased","decrease"], ["reduced","reduce"], ["reduces","reduce"],
  ["affects","affect"], ["affected","affect"], ["detects","detect"],
  ["detected","detect"], ["requires","require"], ["required","require"],
  ["produces","produce"], ["produced","produce"], ["improves","improve"],
  ["improved","improve"], ["developed","develop"], ["develops","develop"],
];
const _SYN_FROM = _SYNONYMS.map(([f]) => f);
const _SYN_TO   = _SYNONYMS.map(([, t]) => t);

function normalizeSynonym(token: string): string {
  for (let i = 0; i < _SYN_FROM.length; i++) {
    if (_SYN_FROM[i] === token) return _SYN_TO[i];
  }
  return token;
}

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 4 — PREPROCESSING
// ══════════════════════════════════════════════════════════════════════════════

function preprocess(text: string): string[] {
  const lower = text.toLowerCase().replace(/[^a-z\s]/g, " ");
  return lower.split(/\s+/)
    .filter(t => t.length >= 3 && !isStop(t))
    .map(normalizeSynonym);
}

function makeShingles(tokens: string[], k = 3): string[] {
  if (tokens.length < k) return [...tokens];
  const out: string[] = [];
  for (let i = 0; i <= tokens.length - k; i++) {
    out.push(tokens.slice(i, i + k).join(" "));
  }
  return out;
}

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 5 — TF‑IDF VECTORIZER
// ══════════════════════════════════════════════════════════════════════════════

function tokenIds(text: string): number[] {
  const words = text.toLowerCase().match(/\b[a-z]{3,}\b/g) || [];
  return words
    .filter(w => !isStop(w))
    .map(normalizeSynonym)
    .map(hashToVocab);
}

// Smoothing: virtual corpus of 50 documents, each word appears in 5 of them
const VIRTUAL_CORPUS_SIZE = 50;
const VIRTUAL_DF_PER_WORD = VIRTUAL_CORPUS_SIZE / 10.0;

function computeIDF(texts: string[]): Float32Array {
  const idf = new Float32Array(VOCAB_SIZE).fill(1);
  const df  = new Float32Array(VOCAB_SIZE);
  const nDocs = texts.length;
  for (const text of texts) {
    const ids = tokenIds(text);
    const seen = new HashTable(512);
    for (const id of ids) {
      if (!seen.has(String(id))) {
        df[id]++;
        seen.put(String(id), 1);
      }
    }
  }
  const totalDocs = nDocs + VIRTUAL_CORPUS_SIZE;
  for (let i = 0; i < VOCAB_SIZE; i++) {
    idf[i] = Math.log((totalDocs + 1) / (df[i] + VIRTUAL_DF_PER_WORD + 1)) + 1;
  }
  return idf;
}

function tfidfVector(text: string, idf: Float32Array): Float32Array {
  const ids = tokenIds(text);
  const tf  = new Float32Array(VOCAB_SIZE);
  for (const id of ids) tf[id]++;
  if (ids.length > 0) {
    for (let i = 0; i < VOCAB_SIZE; i++) tf[i] /= ids.length;
  }
  const v = new Float32Array(VOCAB_SIZE);
  for (let i = 0; i < VOCAB_SIZE; i++) v[i] = tf[i] * idf[i];
  let norm = 0;
  for (let i = 0; i < VOCAB_SIZE; i++) norm += v[i] * v[i];
  norm = Math.sqrt(norm);
  if (norm > 0) for (let i = 0; i < VOCAB_SIZE; i++) v[i] /= norm;
  return v;
}

function cosineSim(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 6 — MINHASH (128 universal hashes)
// ══════════════════════════════════════════════════════════════════════════════

const MH_A: bigint[] = [];
const MH_B: bigint[] = [];
{
  let seed = 0xABCD1234n;
  const M64 = (1n << 64n) - 1n;
  for (let i = 0; i < N_HASH; i++) {
    seed = (seed * 6364136223846793005n + 1442695040888963407n) & M64;
    MH_A.push((seed % (MH_PRIME - 1n)) + 1n);
    seed = (seed * 6364136223846793005n + 1442695040888963407n) & M64;
    MH_B.push(seed % MH_PRIME);
  }
}

function minhashSignature(shingles: string[]): BigUint64Array {
  const MAX = (1n << 64n) - 1n;
  const sig = new BigUint64Array(N_HASH);
  for (let i = 0; i < N_HASH; i++) sig[i] = MAX;
  for (const s of shingles) {
    const x = hashToMH(s);
    for (let i = 0; i < N_HASH; i++) {
      const h = (MH_A[i] * x + MH_B[i]) % MH_PRIME;
      if (h < sig[i]) sig[i] = h;
    }
  }
  return sig;
}

function jaccardFromSigs(sa: BigUint64Array, sb: BigUint64Array): number {
  let matches = 0;
  for (let i = 0; i < N_HASH; i++) if (sa[i] === sb[i]) matches++;
  return matches / N_HASH;
}

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 7 — WL CAUSAL GRAPH FINGERPRINT
// ══════════════════════════════════════════════════════════════════════════════

const ACTION_RE = /\b(discover|found|show|shows|showed|create|build|built|make|made|take|took|give|gave|use|used|raise|raised|pass|passed|approve|approved|increase|increased|reduce|reduces|reduced|lower|lowers|lowered|win|won|find|fight|fought|enter|entered|improve|improves|improved|call|calls|celebrate|celebrated|run|runs|ran|control|controls|controlled|cause|causes|caused|prevent|prevents|prevented|detect|detects|require|requires|produce|produces|produced|include|includes|affect|affects|develop|developed|represent|represents|support|supports|attack|attacks|attacked|bite|bites|bit|protect|protects|generate|generates|apply|applies|compare|compares|measure|measures|estimate|estimates|compute|computes|hike|hikes|hiked|combat|combats|combated|achieve|achieves|achieved|announce|announces|announced|launch|launches|launched|report|reports|reported|confirm|confirms|confirmed|implement|implements|implemented)\b/i;

function cleanWord(w: string): string {
  return w.toLowerCase().replace(/[^a-z]/g, "");
}

function okWord(w: string): boolean {
  const c = cleanWord(w);
  return c.length >= 3 && !isStop(c);
}

interface Triple { s: string; v: string; o: string; }

function extractTriples(text: string): Triple[] {
  const sentences = text.trim().split(/(?<=[.!?])\s+/);
  const triples: Triple[] = [];
  const wr = /\b[a-zA-Z]+\b/g;
  for (const sent of sentences) {
    const words = sent.match(wr) || [];
    const mwords = words.filter(okWord).map(cleanWord);
    const vm = sent.match(ACTION_RE);
    if (vm) {
      const verb = cleanWord(vm[0]);
      const vi = words.findIndex(w => cleanWord(w).startsWith(verb.slice(0, 4)));
      const idx = vi >= 0 ? vi : Math.floor(words.length / 2);
      const before = words.slice(0, idx).filter(okWord).map(cleanWord);
      const after  = words.slice(idx + 1).filter(okWord).map(cleanWord);
      const s = before.length ? before[before.length - 1] : (mwords[0] || null);
      const o = after.length  ? after[0] : (mwords.length > 1 ? mwords[mwords.length - 1] : null);
      if (s && o && s !== o) triples.push({ s, v: verb, o });
    } else if (mwords.length >= 2) {
      const mid = mwords[Math.floor(mwords.length / 2)];
      if (mwords[0] !== mwords[mwords.length - 1]) {
        triples.push({ s: mwords[0], v: mid, o: mwords[mwords.length - 1] });
      }
    }
  }
  return triples;
}

interface Graph {
  nNodes: number;
  concepts: string[];
  nodeTable: HashTable;
  srcArr:    Int32Array;
  dstArr:    Int32Array;
  wgtArr:    Float32Array;
  nEdges:    number;
  degree:    Int32Array;
}

const MAX_NODES = 512;
const MAX_EDGES = 2048;

function makeGraph(): Graph {
  return {
    nNodes:    0,
    concepts:  [],
    nodeTable: new HashTable(MAX_NODES * 2),
    srcArr:    new Int32Array(MAX_EDGES),
    dstArr:    new Int32Array(MAX_EDGES),
    wgtArr:    new Float32Array(MAX_EDGES),
    nEdges:    0,
    degree:    new Int32Array(MAX_NODES),
  };
}

function getOrAddNode(g: Graph, concept: string): number {
  const existing = g.nodeTable.get(concept);
  if (existing >= 0) return existing;
  const id = g.nNodes++;
  g.nodeTable.put(concept, id);
  g.concepts.push(concept);
  return id;
}

function addEdge(g: Graph, si: number, oi: number, w: number): void {
  if (g.nEdges >= MAX_EDGES) return;
  for (let e = 0; e < g.nEdges; e++) {
    if (g.srcArr[e] === si && g.dstArr[e] === oi) {
      g.wgtArr[e] += w;
      g.degree[si]++;
      g.degree[oi]++;
      return;
    }
  }
  const e = g.nEdges++;
  g.srcArr[e] = si;
  g.dstArr[e] = oi;
  g.wgtArr[e] = w;
  g.degree[si]++;
  g.degree[oi]++;
}

function buildGraph(triples: Triple[]): Graph {
  const g = makeGraph();
  const seen = new Int32Array(MAX_NODES).fill(-1);
  for (const { s, o } of triples) {
    const si = getOrAddNode(g, s);
    const oi = getOrAddNode(g, o);
    addEdge(g, si, oi, 1.0);
    if (seen[si] >= 0) addEdge(g, seen[si], oi, 0.5);
    seen[oi] = si;
  }
  return g;
}

function wlHash(g: Graph, useAnchors: boolean): Float32Array {
  const n = g.nNodes;
  if (n === 0) return new Float32Array(FP_LEN);
  const labels = new Float64Array(n);
  for (let i = 0; i < n; i++) labels[i] = hashToLabel(g.concepts[i]);

  let collect: number[];
  if (useAnchors) {
    const k     = Math.min(ANCHOR_K, n);
    const idxs  = Array.from({ length: n }, (_, i) => i);
    for (let i = 1; i < idxs.length; i++) {
      const key = idxs[i];
      let j = i - 1;
      while (j >= 0 && g.degree[idxs[j]] < g.degree[key]) {
        idxs[j + 1] = idxs[j]; j--;
      }
      idxs[j + 1] = key;
    }
    collect = idxs.slice(0, k);
  } else {
    collect = Array.from({ length: n }, (_, i) => i);
  }

  const fp: number[] = [];
  for (let d = 0; d < WL_DEPTH; d++) {
    const newLabels = new Float64Array(n);
    for (let nid = 0; nid < n; nid++) {
      const nbrs: Array<{ label: number; w: number }> = [];
      for (let e = 0; e < g.nEdges; e++) {
        if (g.srcArr[e] === nid) {
          nbrs.push({ label: labels[g.dstArr[e]], w: g.wgtArr[e] });
        }
      }
      // insertion sort (no .sort())
      for (let i = 1; i < nbrs.length; i++) {
        const tmp = nbrs[i]; let j = i - 1;
        while (j >= 0 && nbrs[j].label > tmp.label) {
          nbrs[j + 1] = nbrs[j]; j--;
        }
        nbrs[j + 1] = tmp;
      }
      const nbrStr = nbrs.map(e => `${e.label}:${e.w.toFixed(1)}`).join(",");
      newLabels[nid] = hashToLabel(`${d}:${labels[nid]}:${nbrStr}`);
    }
    for (let i = 0; i < n; i++) labels[i] = newLabels[i];
    for (const nid of collect) fp.push(labels[nid]);
  }

  const arr = new Float32Array(FP_LEN);
  const MAX_SAFE = Number.MAX_SAFE_INTEGER;
  for (let i = 0; i < Math.min(fp.length, FP_LEN); i++) {
    arr[i] = (fp[i] % MAX_SAFE) / MAX_SAFE;
  }
  let norm = 0;
  for (let i = 0; i < FP_LEN; i++) norm += arr[i] * arr[i];
  norm = Math.sqrt(norm);
  if (norm > 0) for (let i = 0; i < FP_LEN; i++) arr[i] /= norm;
  return arr;
}

function buildGraphFP(text: string): Float32Array {
  const triples    = extractTriples(text);
  const g          = buildGraph(triples);
  const useAnchors = text.length >= SMALL_BYTES;
  return wlHash(g, useAnchors);
}

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 8 — MERGE SORT (divide and conquer, no .sort())
// ══════════════════════════════════════════════════════════════════════════════

interface ScoredPair {
  key: string;
  value: number;
}

function mergeSort(items: ScoredPair[]): ScoredPair[] {
  if (items.length <= 1) return [...items];
  const mid   = Math.floor(items.length / 2);
  const left  = mergeSort(items.slice(0, mid));
  const right = mergeSort(items.slice(mid));
  return mergePairs(left, right);
}

function mergePairs(left: ScoredPair[], right: ScoredPair[]): ScoredPair[] {
  const merged: ScoredPair[] = [];
  let i = 0, j = 0;
  while (i < left.length && j < right.length) {
    if (left[i].value >= right[j].value) { merged.push(left[i++]); }
    else                                  { merged.push(right[j++]); }
  }
  while (i < left.length)  merged.push(left[i++]);
  while (j < right.length) merged.push(right[j++]);
  return merged;
}

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 9 — DYNAMIC WEIGHTS
// ══════════════════════════════════════════════════════════════════════════════

function dynamicWeights(nTokens: number, corpusSize: number): [number, number, number] {
  if (corpusSize <= 5) {
    if (nTokens < 30)  return [0.25, 0.60, 0.15];
    if (nTokens < 100) return [0.20, 0.60, 0.20];
    return [0.20, 0.50, 0.30];
  }
  if (nTokens < 30)  return [0.60, 0.30, 0.10];
  if (nTokens < 100) return [0.45, 0.35, 0.20];
  return [0.35, 0.35, 0.30];
}

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 10 — MATCHED SECTION HIGHLIGHTING
// ══════════════════════════════════════════════════════════════════════════════

interface MatchedSection {
  id: string;
  textA: string;
  textB: string;
  startA: number; endA: number;
  startB: number; endB: number;
  similarity: number;
  type: "exact" | "paraphrase";
}

function simpleTokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^\w\s]/g, "").split(/\s+/).filter(Boolean);
}

function findTextSpan(text: string, tokens: string[], startIdx: number, len: number): { start: number; end: number } {
  const lower = text.toLowerCase();
  let pos = 0;
  for (let i = 0; i < startIdx; i++) {
    const idx = lower.indexOf(tokens[i], pos);
    if (idx >= 0) pos = idx + tokens[i].length;
  }
  const start = lower.indexOf(tokens[startIdx], pos);
  if (start < 0) return { start: 0, end: 0 };
  let end = start;
  for (let i = startIdx; i < startIdx + len && i < tokens.length; i++) {
    const idx = lower.indexOf(tokens[i], end);
    if (idx >= 0) end = idx + tokens[i].length;
  }
  return { start, end };
}

function buildNgramTable(tokens: string[], n: number): HashTable {
  const table = new HashTable(tokens.length * 4 + 64);
  for (let i = 0; i <= tokens.length - n; i++) {
    const gram = tokens.slice(i, i + n).join(" ");
    if (!table.has(gram)) table.put(gram, i);
  }
  return table;
}

function findSharedTokenSpans(
  textA: string, tokensA: string[],
  textB: string, tokensB: string[],
  existingA: Array<[number, number]>,
  existingB: Array<[number, number]>,
): MatchedSection[] {
  const bTable = new HashTable(tokensB.length * 2 + 64);
  for (let i = 0; i < tokensB.length; i++) {
    if (!bTable.has(tokensB[i])) bTable.put(tokensB[i], i);
  }
  const sections: MatchedSection[] = [];
  let matchId = 1000;
  for (let iA = 0; iA < tokensA.length; iA++) {
    const tok = tokensA[iA];
    if (tok.length < 4) continue;
    const iB = bTable.get(tok);
    if (iB < 0) continue;
    const spanA = findTextSpan(textA, tokensA, iA, 1);
    const spanB = findTextSpan(textB, tokensB, iB, 1);
    if (spanA.start === spanA.end || spanB.start === spanB.end) continue;
    const coveredA = existingA.some(([s, e]) => spanA.start >= s && spanA.end <= e);
    const coveredB = existingB.some(([s, e]) => spanB.start >= s && spanB.end <= e);
    if (coveredA || coveredB) continue;
    sections.push({
      id: `para-${matchId++}`,
      textA: textA.slice(spanA.start, spanA.end),
      textB: textB.slice(spanB.start, spanB.end),
      startA: spanA.start, endA: spanA.end,
      startB: spanB.start, endB: spanB.end,
      similarity: 0.6,
      type: "paraphrase",
    });
  }
  return sections;
}

function findMatchedSections(textA: string, textB: string): MatchedSection[] {
  const tokensA = simpleTokenize(textA);
  const tokensB = simpleTokenize(textB);
  const exactMatches: MatchedSection[] = [];
  const usedA = new Uint8Array(tokensA.length);
  const usedB = new Uint8Array(tokensB.length);
  let matchId = 0;

  for (const n of [8, 6, 4, 3]) {
    const tableA = buildNgramTable(tokensA, n);
    const tableB = buildNgramTable(tokensB, n);
    for (const [gram, posA] of tableA.entries()) {
      const posB = tableB.get(gram);
      if (posB < 0) continue;
      if (usedA[posA] || usedB[posB]) continue;
      let len = n;
      while (
        posA + len < tokensA.length &&
        posB + len < tokensB.length &&
        tokensA[posA + len] === tokensB[posB + len]
      ) len++;
      const locA = findTextSpan(textA, tokensA, posA, len);
      const locB = findTextSpan(textB, tokensB, posB, len);
      if (locA.start === locA.end || locB.start === locB.end) continue;
      for (let k = posA; k < posA + len; k++) usedA[k] = 1;
      for (let k = posB; k < posB + len; k++) usedB[k] = 1;
      exactMatches.push({
        id: `exact-${matchId++}`,
        textA: textA.slice(locA.start, locA.end),
        textB: textB.slice(locB.start, locB.end),
        startA: locA.start, endA: locA.end,
        startB: locB.start, endB: locB.end,
        similarity: 1.0,
        type: "exact",
      });
    }
  }

  // merge overlapping exact matches
  exactMatches.sort((a, b) => a.startA - b.startA);
  const merged: MatchedSection[] = exactMatches.length ? [exactMatches[0]] : [];
  for (let i = 1; i < exactMatches.length; i++) {
    const last = merged[merged.length - 1];
    const curr = exactMatches[i];
    if (curr.startA <= last.endA && curr.startB <= last.endB) {
      last.endA = Math.max(last.endA, curr.endA);
      last.endB = Math.max(last.endB, curr.endB);
      last.textA = textA.slice(last.startA, last.endA);
      last.textB = textB.slice(last.startB, last.endB);
    } else {
      merged.push(curr);
    }
  }

  const exactRangesA = merged.map(m => [m.startA, m.endA] as [number, number]);
  const exactRangesB = merged.map(m => [m.startB, m.endB] as [number, number]);
  const paraMatches  = findSharedTokenSpans(
    textA, tokensA, textB, tokensB, exactRangesA, exactRangesB);
  return [...merged, ...paraMatches];
}

// ══════════════════════════════════════════════════════════════════════════════
//  MODULE 11 — SHARED WORD COUNT
// ══════════════════════════════════════════════════════════════════════════════

function sharedWordStats(tokensA: string[], tokensB: string[]): {
  uniqueA: number; uniqueB: number; shared: number;
} {
  const tableA = new HashTable(tokensA.length * 2 + 64);
  const tableB = new HashTable(tokensB.length * 2 + 64);
  for (const t of tokensA) tableA.put(t, (tableA.get(t, 0)) + 1);
  for (const t of tokensB) tableB.put(t, (tableB.get(t, 0)) + 1);
  let shared = 0;
  for (const [tok] of tableA.entries()) {
    if (tableB.has(tok)) shared++;
  }
  return {
    uniqueA: tableA.size - shared,
    uniqueB: tableB.size - shared,
    shared,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
//  MAIN HANDLER
// ══════════════════════════════════════════════════════════════════════════════

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { textA, textB } = await req.json();
    if (!textA || !textB || typeof textA !== "string" || typeof textB !== "string") {
      return new Response(
        JSON.stringify({ error: "textA and textB are required strings" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Preprocess
    const tokensA   = preprocess(textA);
    const tokensB   = preprocess(textB);
    const shinglesA = makeShingles(tokensA);
    const shinglesB = makeShingles(tokensB);

    // Raw tokens (no synonym expansion) for exact reuse detection
    const rawTokensA = textA.toLowerCase().replace(/[^a-z\s]/g, " ")
      .split(/\s+/).filter(t => t.length >= 3 && !isStop(t));
    const rawTokensB = textB.toLowerCase().replace(/[^a-z\s]/g, " ")
      .split(/\s+/).filter(t => t.length >= 3 && !isStop(t));

    // TF‑IDF
    const idf      = computeIDF([textA, textB]);
    const tfVecA   = tfidfVector(textA, idf);
    const tfVecB   = tfidfVector(textB, idf);

    // Graph fingerprint
    const graphFpA = buildGraphFP(textA);
    const graphFpB = buildGraphFP(textB);

    // MinHash
    const mhSigA   = minhashSignature(shinglesA);
    const mhSigB   = minhashSignature(shinglesB);

    // Similarity signals
    const tfidfScore = cosineSim(tfVecA, tfVecB);
    const graphScore = cosineSim(graphFpA, graphFpB);
    const mhJaccard  = jaccardFromSigs(mhSigA, mhSigB);

    // Token Jaccard (synonym-normalised)
    const tokenTableA = new HashTable(tokensA.length * 2 + 64);
    const tokenTableB = new HashTable(tokensB.length * 2 + 64);
    for (const t of tokensA) tokenTableA.put(t, 1);
    for (const t of tokensB) tokenTableB.put(t, 1);
    let sharedTok = 0, unionTok = tokenTableA.size;
    for (const [tok] of tokenTableB.entries()) {
      if (tokenTableA.has(tok)) sharedTok++;
      else unionTok++;
    }
    const tokenJaccard = unionTok > 0 ? sharedTok / unionTok : 0;
    const jaccardScore = 0.4 * mhJaccard + 0.6 * tokenJaccard;

    // Raw Jaccard (exact word reuse, no synonyms)
    const rawTableA = new HashTable(rawTokensA.length * 2 + 64);
    const rawTableB = new HashTable(rawTokensB.length * 2 + 64);
    for (const t of rawTokensA) rawTableA.put(t, 1);
    for (const t of rawTokensB) rawTableB.put(t, 1);
    let sharedRaw = 0, unionRaw = rawTableA.size;
    for (const [tok] of rawTableB.entries()) {
      if (rawTableA.has(tok)) sharedRaw++;
      else unionRaw++;
    }
    const jaccardRaw = unionRaw > 0 ? sharedRaw / unionRaw : 0;

    const nTok = tokensA.length + tokensB.length;
    const lexical = tfidfScore + 0.6 * tokenJaccard;

    // Guard rules (from original algorithm)
    const isPureStructural = lexical < 0.15 && graphScore > 0.50 && graphScore > lexical * 4.0;
    const isHomonym = (
      !isPureStructural &&
      tfidfScore >= 0.15 && tfidfScore <= 0.65 &&
      tokenJaccard <= 0.25 &&
      graphScore > 0.50
    );
    const isShortSVOFP = (
      !isPureStructural && !isHomonym &&
      nTok <= 6 &&
      tokenJaccard < 0.50 &&
      graphScore > 0.60
    );

    const NEGATION_WORDS = ["not","no","never","neither","nor","nobody","nothing",
                             "nowhere","hardly","barely","scarcely"];
    function hasNegation(text: string): boolean {
      const words = text.toLowerCase().split(/\s+/);
      return words.some(w => NEGATION_WORDS.includes(w));
    }
    const negationMismatch = hasNegation(textA) !== hasNegation(textB);

    function extractNumbers(text: string): string[] {
      return text.match(/\b\d+\.?\d*\b/g) || [];
    }
    let numsA = extractNumbers(textA);
    let numsB = extractNumbers(textB);
    // insertion sort for numbers
    for (let i = 1; i < numsA.length; i++) {
      const cur = numsA[i]; let j = i - 1;
      while (j >= 0 && numsA[j] > cur) { numsA[j+1] = numsA[j]; j--; }
      numsA[j+1] = cur;
    }
    for (let i = 1; i < numsB.length; i++) {
      const cur = numsB[i]; let j = i - 1;
      while (j >= 0 && numsB[j] > cur) { numsB[j+1] = numsB[j]; j--; }
      numsB[j+1] = cur;
    }
    const numberMismatch = numsA.length > 0 && numsB.length > 0 &&
      JSON.stringify(numsA) !== JSON.stringify(numsB);

    let effectiveGraph = graphScore;
    if      (isPureStructural) effectiveGraph = graphScore * 0.10;
    else if (isHomonym)        effectiveGraph = graphScore * 0.10;
    else if (isShortSVOFP)     effectiveGraph = graphScore * 0.15;

    let hybridScore: number;
    if (tfidfScore >= 0.75) {
      if (jaccardRaw >= 0.50) {
        const wTf = jaccardRaw >= 0.80 ? 0.95 : (jaccardRaw >= 0.65 ? 0.92 : 0.87);
        const effTf = (jaccardRaw >= 0.95 && tfidfScore >= 0.75)
          ? Math.min(tfidfScore * 1.08, 1.0)
          : tfidfScore;
        hybridScore = wTf * effTf + 0.03 * effectiveGraph + 0.02 * 0.6 * tokenJaccard;
      } else {
        hybridScore = 0.68 * tfidfScore + 0.18 * effectiveGraph + 0.14 * 0.6 * tokenJaccard;
      }
    } else if (nTok <= 6) {
      hybridScore = 0.40 * tfidfScore + 0.20 * effectiveGraph + 0.40 * 0.6 * tokenJaccard;
    } else {
      const [wTf, wG, wJ] = dynamicWeights(nTok, 2);
      hybridScore = wTf * tfidfScore + wG * effectiveGraph + wJ * jaccardScore;
    }

    // Hard caps
    if (isPureStructural) {
      hybridScore = Math.min(hybridScore, 0.04);
    } else if (isHomonym) {
      const hmCap = tfidfScore < 0.25 ? 0.04 : (tokenJaccard < 0.21 ? 0.09 : 0.12);
      hybridScore = Math.min(hybridScore, hmCap);
    } else if (isShortSVOFP) {
      hybridScore = Math.min(hybridScore, 0.14);
    }
    if (negationMismatch) hybridScore *= 0.08;
    if (numberMismatch)   hybridScore *= 0.28;

    const label = hybridScore >= 0.70 ? "High similarity"
                : hybridScore >= 0.40 ? "Moderate similarity"
                : "Low similarity";

    // Highlights and coverage
    const matchedSections = findMatchedSections(textA, textB);
    const matchedCharsA = matchedSections
      .filter(s => s.type === "exact")
      .reduce((sum, s) => sum + (s.endA - s.startA), 0);
    const matchedCharsB = matchedSections
      .filter(s => s.type === "exact")
      .reduce((sum, s) => sum + (s.endB - s.startB), 0);
    const avgCoverage = (
      (matchedCharsA / Math.max(textA.length, 1)) +
      (matchedCharsB / Math.max(textB.length, 1))
    ) / 2;

    const blendedScore = hybridScore * 0.75 + avgCoverage * 0.25;
    const overallScore = Math.min(Math.round(blendedScore * 100), 100);

    const wordStats = sharedWordStats(tokensA, tokensB);

    const signalPairs: ScoredPair[] = [
      { key: "tfidf",   value: tfidfScore   },
      { key: "graph",   value: effectiveGraph },
      { key: "jaccard", value: jaccardScore },
    ];
    const rankedSignals = mergeSort(signalPairs);

    const result = {
      overallScore,
      matchedSections,
      summary: {
        wordCountA:      tokensA.length,
        wordCountB:      tokensB.length,
        uniquePhrasesA:  wordStats.uniqueA,
        uniquePhrasesB:  wordStats.uniqueB,
        sharedPhrases:   wordStats.shared,
        matchingBlocks:  matchedSections.filter(s => s.type === "exact").length,
        paraphraseHints: matchedSections.filter(s => s.type === "paraphrase").length,
      },
      algorithm: {
        tfidfScore:          Math.round(tfidfScore       * 10000) / 10000,
        graphScore:          Math.round(graphScore       * 10000) / 10000,
        effectiveGraph:      Math.round(effectiveGraph   * 10000) / 10000,
        jaccardScore:        Math.round(jaccardScore     * 10000) / 10000,
        tokenJaccard:        Math.round(tokenJaccard     * 10000) / 10000,
        jaccardRaw:          Math.round(jaccardRaw       * 10000) / 10000,
        mhJaccard:           Math.round(mhJaccard        * 10000) / 10000,
        hybridScore:         Math.round(hybridScore      * 10000) / 10000,
        avgCoverage:         Math.round(avgCoverage      * 10000) / 10000,
        label,
        guards: {
          isPureStructural,
          isHomonym,
          isShortSVOFP,
          negationMismatch,
          numberMismatch,
        },
        strongestSignal: rankedSignals[0].key,
      },
    };

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
