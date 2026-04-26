"use client";

import { useEffect, useState } from "react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { TrendingUp, Zap, DollarSign, Activity, RefreshCw, AlertTriangle } from "lucide-react";
import { MODEL_LABELS, MODEL_COLORS, formatCostLarge, formatTokens } from "@/lib/data";

const BUDGET_SOFT = 10;
const BUDGET_HARD = 25;
const MODELS = ["claude-haiku-4-5", "claude-sonnet-4-6", "claude-opus-4-7"];

interface UsageData {
  generated: string;
  source: "sample" | "openclaw";
  daily: Array<{
    date: string;
    tokensIn: number;
    tokensOut: number;
    cost: number;
    byModel: Record<string, { tokensIn: number; tokensOut: number; cost: number }>;
  }>;
  totals: {
    tokensIn: number;
    tokensOut: number;
    cost: number;
    byModel: Record<string, { tokensIn: number; tokensOut: number; cost: number; sessions: number }>;
  };
}

function StatCard({ icon: Icon, label, value, sub, color = "text-white" }: {
  icon: React.ElementType; label: string; value: string; sub?: string; color?: string;
}) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 flex items-start gap-4">
      <div className="bg-zinc-800 p-2.5 rounded-lg mt-0.5">
        <Icon className="w-5 h-5 text-zinc-400" />
      </div>
      <div>
        <p className="text-zinc-500 text-sm">{label}</p>
        <p className={`text-2xl font-bold mt-0.5 ${color}`}>{value}</p>
        {sub && <p className="text-zinc-600 text-xs mt-1">{sub}</p>}
      </div>
    </div>
  );
}

function BudgetBar({ cost, monthly }: { cost: number; monthly: number }) {
  const pct = Math.min((monthly / BUDGET_HARD) * 100, 100);
  const color = monthly < BUDGET_SOFT ? "bg-emerald-500" : monthly < BUDGET_HARD ? "bg-amber-500" : "bg-red-500";
  const status = monthly < BUDGET_SOFT ? "✅ On track" : monthly < BUDGET_HARD ? "⚠️ Watch it" : "🚨 Over budget";
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
      <div className="flex justify-between items-center mb-3">
        <span className="text-zinc-400 text-sm font-medium">Monthly Budget</span>
        <span className="text-zinc-500 text-xs">{status}</span>
      </div>
      <div className="w-full bg-zinc-800 rounded-full h-3 mb-3">
        <div className={`${color} h-3 rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
      </div>
      <div className="flex justify-between text-xs text-zinc-600">
        <span>$0</span>
        <span className="text-zinc-400">{formatCostLarge(monthly)} projected</span>
        <span>Hard limit ${BUDGET_HARD}</span>
      </div>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-zinc-900 border border-zinc-700 rounded-lg p-3 text-sm">
      <p className="text-zinc-400 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }}>{p.name}: {p.name?.includes("Cost") ? `$${Number(p.value).toFixed(4)}` : formatTokens(p.value)}</p>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const [data, setData] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/usage");
      const json = await res.json();
      setData(json);
      setLastRefresh(new Date());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-zinc-500 flex items-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin" />
          Loading usage data…
        </div>
      </div>
    );
  }

  if (!data) return null;

  const today = data.daily[data.daily.length - 1];
  const todayCost = today?.cost ?? 0;
  const daysInMonth = new Date().getDate();
  const monthlyProjection = (data.totals.cost / daysInMonth) * 30;
  const totalTokens = data.totals.tokensIn + data.totals.tokensOut;
  const avgDailyCost = data.totals.cost / Math.max(data.daily.length, 1);

  // Chart data — last 14 days
  const chartDaily = data.daily.slice(-14).map(d => ({
    date: d.date.slice(5), // MM-DD
    Cost: +d.cost.toFixed(4),
    ...Object.fromEntries(
      MODELS.map(m => [MODEL_LABELS[m] ?? m, d.byModel?.[m]?.tokensIn ?? 0])
    ),
  }));

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <div className="border-b border-zinc-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🦞</span>
          <div>
            <h1 className="text-lg font-bold text-white">Lobby Usage</h1>
            <p className="text-zinc-600 text-xs">Claude API · Token & Cost Monitor</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {data.source === "sample" && (
            <div className="flex items-center gap-1.5 text-amber-500 text-xs bg-amber-500/10 px-3 py-1.5 rounded-full border border-amber-500/20">
              <AlertTriangle className="w-3 h-3" />
              Sample data — connect Anthropic key for live usage
            </div>
          )}
          <button
            onClick={load}
            className="text-zinc-600 hover:text-zinc-400 transition-colors flex items-center gap-1.5 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            {lastRefresh ? `Updated ${lastRefresh.toLocaleTimeString()}` : "Refresh"}
          </button>
        </div>
      </div>

      <div className="px-6 py-6 max-w-7xl mx-auto space-y-6">

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={DollarSign} label="Today's Cost" value={formatCostLarge(todayCost)} sub="current session window" color="text-emerald-400" />
          <StatCard icon={TrendingUp} label="Monthly Projection" value={formatCostLarge(monthlyProjection)} sub={`avg $${avgDailyCost.toFixed(3)}/day`} color={monthlyProjection < BUDGET_SOFT ? "text-emerald-400" : monthlyProjection < BUDGET_HARD ? "text-amber-400" : "text-red-400"} />
          <StatCard icon={Zap} label="Total Tokens" value={formatTokens(totalTokens)} sub={`${formatTokens(data.totals.tokensIn)} in · ${formatTokens(data.totals.tokensOut)} out`} />
          <StatCard icon={Activity} label="Total Cost" value={formatCostLarge(data.totals.cost)} sub={`across ${data.daily.length} days tracked`} />
        </div>

        {/* Budget bar */}
        <BudgetBar cost={data.totals.cost} monthly={monthlyProjection} />

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Cost trend */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-zinc-300 mb-4">Cost Trend — Last 14 Days</h2>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartDaily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="date" tick={{ fill: "#71717a", fontSize: 11 }} />
                <YAxis tick={{ fill: "#71717a", fontSize: 11 }} tickFormatter={v => `$${v}`} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="Cost" stroke="#22d3ee" strokeWidth={2} dot={false} name="Cost" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Token usage by model */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-zinc-300 mb-4">Token Usage by Model — Last 14 Days</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartDaily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="date" tick={{ fill: "#71717a", fontSize: 11 }} />
                <YAxis tick={{ fill: "#71717a", fontSize: 11 }} tickFormatter={v => formatTokens(v)} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ color: "#71717a", fontSize: 12 }} />
                {MODELS.map(m => (
                  <Bar key={m} dataKey={MODEL_LABELS[m] ?? m} stackId="a" fill={MODEL_COLORS[m]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Model breakdown table */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-zinc-300 mb-4">Breakdown by Model</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-zinc-500 text-xs border-b border-zinc-800">
                  <th className="text-left pb-3 font-medium">Model</th>
                  <th className="text-right pb-3 font-medium">Sessions</th>
                  <th className="text-right pb-3 font-medium">Tokens In</th>
                  <th className="text-right pb-3 font-medium">Tokens Out</th>
                  <th className="text-right pb-3 font-medium">Cost</th>
                  <th className="text-right pb-3 font-medium">% of Total</th>
                </tr>
              </thead>
              <tbody>
                {MODELS.filter(m => data.totals.byModel?.[m]).map(m => {
                  const row = data.totals.byModel[m];
                  const pct = data.totals.cost > 0 ? (row.cost / data.totals.cost) * 100 : 0;
                  return (
                    <tr key={m} className="border-b border-zinc-800/50 hover:bg-zinc-800/30 transition-colors">
                      <td className="py-3 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full inline-block" style={{ background: MODEL_COLORS[m] }} />
                        <span className="text-zinc-300">{MODEL_LABELS[m] ?? m}</span>
                      </td>
                      <td className="py-3 text-right text-zinc-400">{row.sessions}</td>
                      <td className="py-3 text-right text-zinc-400">{formatTokens(row.tokensIn)}</td>
                      <td className="py-3 text-right text-zinc-400">{formatTokens(row.tokensOut)}</td>
                      <td className="py-3 text-right text-zinc-300 font-medium">{formatCostLarge(row.cost)}</td>
                      <td className="py-3 text-right">
                        <span className="text-zinc-500 text-xs">{pct.toFixed(1)}%</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="text-zinc-400 font-semibold text-xs">
                  <td className="pt-4">Total</td>
                  <td />
                  <td className="pt-4 text-right">{formatTokens(data.totals.tokensIn)}</td>
                  <td className="pt-4 text-right">{formatTokens(data.totals.tokensOut)}</td>
                  <td className="pt-4 text-right text-white font-bold">{formatCostLarge(data.totals.cost)}</td>
                  <td className="pt-4 text-right text-zinc-500">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Daily history */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-zinc-300 mb-4">Daily History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-zinc-500 text-xs border-b border-zinc-800">
                  <th className="text-left pb-3 font-medium">Date</th>
                  <th className="text-right pb-3 font-medium">Tokens In</th>
                  <th className="text-right pb-3 font-medium">Tokens Out</th>
                  <th className="text-right pb-3 font-medium">Daily Cost</th>
                </tr>
              </thead>
              <tbody>
                {[...data.daily].reverse().slice(0, 14).map(d => (
                  <tr key={d.date} className="border-b border-zinc-800/50 hover:bg-zinc-800/30 transition-colors">
                    <td className="py-2.5 text-zinc-400">{d.date}</td>
                    <td className="py-2.5 text-right text-zinc-400">{formatTokens(d.tokensIn)}</td>
                    <td className="py-2.5 text-right text-zinc-400">{formatTokens(d.tokensOut)}</td>
                    <td className="py-2.5 text-right text-zinc-300">{formatCostLarge(d.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-center text-zinc-700 text-xs pb-4">
          Built by Lobby 🦞 · {data.source === "sample" ? "Sample data" : "Live OpenClaw data"} · Refreshes on page load
        </p>
      </div>
    </div>
  );
}
