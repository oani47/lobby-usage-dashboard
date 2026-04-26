export type ModelKey = "claude-haiku-4-5" | "claude-sonnet-4-6" | "claude-opus-4-7";

export const PRICING: Record<ModelKey, { input: number; output: number }> = {
  "claude-haiku-4-5":  { input: 0.80,  output: 4.00  },
  "claude-sonnet-4-6": { input: 3.00,  output: 15.00 },
  "claude-opus-4-7":   { input: 15.00, output: 75.00 },
};

export const MODEL_LABELS: Record<string, string> = {
  "claude-haiku-4-5":  "Haiku",
  "claude-sonnet-4-6": "Sonnet",
  "claude-opus-4-7":   "Opus",
};

export const MODEL_COLORS: Record<string, string> = {
  "claude-haiku-4-5":  "#22d3ee",
  "claude-sonnet-4-6": "#a78bfa",
  "claude-opus-4-7":   "#f97316",
};

export interface DailyEntry {
  date: string;
  tokensIn: number;
  tokensOut: number;
  cost: number;
  byModel: Record<string, { tokensIn: number; tokensOut: number; cost: number }>;
}

export interface UsageData {
  generated: string;
  daily: DailyEntry[];
  totals: {
    tokensIn: number;
    tokensOut: number;
    cost: number;
    byModel: Record<string, { tokensIn: number; tokensOut: number; cost: number; sessions: number }>;
  };
}

export function estimateCost(model: string, tokensIn: number, tokensOut: number): number {
  const pricing = PRICING[model as ModelKey];
  if (!pricing) return 0;
  return (tokensIn * pricing.input / 1_000_000) + (tokensOut * pricing.output / 1_000_000);
}

export function formatCost(cost: number): string {
  if (cost < 0.01) return `$${(cost * 100).toFixed(3)}¢`;
  return `$${cost.toFixed(4)}`;
}

export function formatCostLarge(cost: number): string {
  return `$${cost.toFixed(2)}`;
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return `${n}`;
}
