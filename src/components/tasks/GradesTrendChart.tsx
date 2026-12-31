"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp } from "lucide-react";

export interface GradeTrendPoint {
  label: string;
  average: number;
  count: number;
}

interface GradesTrendChartProps {
  points: GradeTrendPoint[];
}

export default function GradesTrendChart({ points }: GradesTrendChartProps) {
  if (points.length === 0) {
    return null;
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <TrendingUp className="h-4 w-4 text-primary shrink-0" />
          <h3 className="text-sm font-bold text-ink truncate">Tren Nilai</h3>
        </div>
        <span className="text-[11px] text-ink-muted tabular-nums shrink-0">
          {points.length} titik
        </span>
      </div>

      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={points}
            margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
          >
            <defs>
              <linearGradient id="lumoGradeArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.32} />
                <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="var(--edge)"
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--ink-muted)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: "var(--ink-muted)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--card)",
                borderColor: "var(--edge)",
                borderRadius: "16px",
                fontSize: "12px",
                color: "var(--ink)",
              }}
              formatter={(value) => [`${value}`, "Rata-rata"]}
            />
            <Area
              type="monotone"
              dataKey="average"
              stroke="var(--primary)"
              strokeWidth={2.5}
              fill="url(#lumoGradeArea)"
              dot={{ r: 3.5, fill: "var(--primary)", strokeWidth: 0 }}
              activeDot={{ r: 5, fill: "var(--primary)" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
