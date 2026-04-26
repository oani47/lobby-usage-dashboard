import { NextResponse } from "next/server";
import { execSync } from "child_process";
import { estimateCost, MODEL_LABELS } from "@/lib/data";

interface Session {
  key?: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  updatedAt?: string;
}

function getOpenClawSessions(): Session[] {
  try {
    const out = execSync("openclaw status --json", { timeout: 10000 }).toString();
    const data = JSON.parse(out);
    const sessions = data?.sessions;
    if (Array.isArray(sessions)) return sessions;
    if (sessions?.recent) return sessions.recent;
    return [];
  } catch {
    return [];
  }
}

function generateSampleData() {
  const days = 30;
  const models = ["claude-haiku-4-5", "claude-sonnet-4-6", "claude-opus-4-7"];
  const daily = [];
  const totals = {
    tokensIn: 0, tokensOut: 0, cost: 0,
    byModel: {} as Record<string, { tokensIn: number; tokensOut: number; cost: number; sessions: number }>
  };

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split("T")[0];

    const byModel: Record<string, { tokensIn: number; tokensOut: number; cost: number }> = {};
    let dayIn = 0, dayOut = 0, dayCost = 0;

    for (const model of models) {
      const multiplier = model === "claude-haiku-4-5" ? 3 : model === "claude-sonnet-4-6" ? 1.5 : 0.3;
      const variance = 0.5 + Math.random();
      const tIn = Math.floor(50000 * multiplier * variance);
      const tOut = Math.floor(8000 * multiplier * variance);
      const cost = estimateCost(model, tIn, tOut);

      byModel[model] = { tokensIn: tIn, tokensOut: tOut, cost };
      dayIn += tIn; dayOut += tOut; dayCost += cost;

      if (!totals.byModel[model]) totals.byModel[model] = { tokensIn: 0, tokensOut: 0, cost: 0, sessions: 0 };
      totals.byModel[model].tokensIn += tIn;
      totals.byModel[model].tokensOut += tOut;
      totals.byModel[model].cost += cost;
      totals.byModel[model].sessions += Math.floor(2 * multiplier * variance);
    }

    daily.push({ date: dateStr, tokensIn: dayIn, tokensOut: dayOut, cost: dayCost, byModel });
    totals.tokensIn += dayIn;
    totals.tokensOut += dayOut;
    totals.cost += dayCost;
  }

  return { generated: new Date().toISOString(), daily, totals };
}

export async function GET() {
  const sessions = getOpenClawSessions();

  if (!sessions.length) {
    // Fall back to sample data with a flag
    const sample = generateSampleData();
    return NextResponse.json({ ...sample, source: "sample" });
  }

  // Build totals from live sessions
  const byModel: Record<string, { tokensIn: number; tokensOut: number; cost: number; sessions: number }> = {};
  let totalIn = 0, totalOut = 0, totalCost = 0;

  for (const s of sessions) {
    const model = s.model ?? "unknown";
    const tIn = s.inputTokens ?? 0;
    const tOut = s.outputTokens ?? 0;
    const cost = estimateCost(model, tIn, tOut);

    if (!byModel[model]) byModel[model] = { tokensIn: 0, tokensOut: 0, cost: 0, sessions: 0 };
    byModel[model].tokensIn += tIn;
    byModel[model].tokensOut += tOut;
    byModel[model].cost += cost;
    byModel[model].sessions++;
    totalIn += tIn;
    totalOut += tOut;
    totalCost += cost;
  }

  // Build a single "today" entry from live data
  const today = new Date().toISOString().split("T")[0];
  const dayByModel: Record<string, { tokensIn: number; tokensOut: number; cost: number }> = {};
  for (const [m, v] of Object.entries(byModel)) {
    dayByModel[m] = { tokensIn: v.tokensIn, tokensOut: v.tokensOut, cost: v.cost };
  }

  return NextResponse.json({
    generated: new Date().toISOString(),
    source: "openclaw",
    daily: [{ date: today, tokensIn: totalIn, tokensOut: totalOut, cost: totalCost, byModel: dayByModel }],
    totals: { tokensIn: totalIn, tokensOut: totalOut, cost: totalCost, byModel },
  });
}
