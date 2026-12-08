"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";

export interface CategoryStatItem {
  category_id: string;
  category_name: string;
  total_feedback: number;
  total_answers: number;
  no_count: number;
  yes_count: number;
  problem_rate: number;
}

export interface MonthlyStatItem {
  month_key: string;
  month_label: string;
  feedback_count: number;
  no_count: number;
  yes_count: number;
  problem_rate: number;
}

export interface AreaStatItem {
  area: string;
  total_feedback: number;
  total_answers: number;
  no_count: number;
  problem_rate: number;
}

interface AdminChartsProps {
  categoryStats: CategoryStatItem[];
  monthlyStats: MonthlyStatItem[];
  areaStats: AreaStatItem[];
  totalYes: number;
  totalNo: number;
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
      {message}
    </div>
  );
}

export function AdminCharts({
  categoryStats,
  monthlyStats,
  areaStats,
  totalYes,
  totalNo,
}: AdminChartsProps) {
  const pieData = [
    { name: "YES (Satisfactory)", value: totalYes, color: "#16a34a" },
    { name: "NO (Problem)", value: totalNo, color: "#dc2626" },
  ].filter((d) => d.value > 0);

  const topAreas = areaStats.slice(0, 8);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* 1. Problem rate per category (Bar) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="mb-4">
          <h2 className="text-base font-bold text-brand-navy">
            Problem Rate by Category (%)
          </h2>
          <p className="text-xs text-slate-500">
            Percentage of &ldquo;NO&rdquo; responses per infrastructure category
          </p>
        </div>

        {categoryStats.every((c) => c.total_answers === 0) ? (
          <EmptyChart message="No responses recorded yet to calculate category problem rates." />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryStats}
                margin={{ top: 10, right: 12, left: -12, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="category_name"
                  tick={{ fontSize: 11, fill: "#475569" }}
                  angle={-18}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#475569" }}
                  unit="%"
                />
                <Tooltip
                  formatter={(value) => [`${value ?? 0}%`, "Problem Rate"]}
                  contentStyle={{
                    borderRadius: "8px",
                    borderColor: "#cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="problem_rate"
                  name="Problem Rate"
                  fill="#1672b8"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 2. Feedback over time (Line) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="mb-4">
          <h2 className="text-base font-bold text-brand-navy">
            Feedback Over Time
          </h2>
          <p className="text-xs text-slate-500">
            Monthly submissions compared with total &ldquo;NO&rdquo; problem flags
          </p>
        </div>

        {monthlyStats.length === 0 ? (
          <EmptyChart message="No monthly feedback history available yet." />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={monthlyStats}
                margin={{ top: 10, right: 16, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="month_label"
                  tick={{ fontSize: 11, fill: "#475569" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#475569" }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    borderColor: "#cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line
                  type="monotone"
                  dataKey="feedback_count"
                  name="Submissions"
                  stroke="#123456"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="no_count"
                  name="NO Responses"
                  stroke="#dc2626"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 3. YES vs NO share (Pie) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="mb-4">
          <h2 className="text-base font-bold text-brand-navy">
            YES vs NO Response Share
          </h2>
          <p className="text-xs text-slate-500">
            Overall ratio of satisfactory (YES) to problem (NO) answers
          </p>
        </div>

        {pieData.length === 0 ? (
          <EmptyChart message="No YES/NO answers recorded yet." />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    borderColor: "#cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 4. Problem count per area (Bar + Heatmap intensity table) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="mb-4">
          <h2 className="text-base font-bold text-brand-navy">
            Problem Count by Area
          </h2>
          <p className="text-xs text-slate-500">
            Top areas ranked by total &ldquo;NO&rdquo; problem flags
          </p>
        </div>

        {topAreas.length === 0 ? (
          <EmptyChart message="No area data recorded yet." />
        ) : (
          <div className="space-y-4">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topAreas}
                  margin={{ top: 6, right: 12, left: -16, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="area"
                    tick={{ fontSize: 10, fill: "#475569" }}
                    interval={0}
                    tickFormatter={(val: string) =>
                      val.length > 14 ? `${val.slice(0, 12)}…` : val
                    }
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#475569" }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      borderColor: "#cbd5e1",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="no_count"
                    name="NO Responses"
                    fill="#0d4f83"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Area / Ward</th>
                    <th className="px-3 py-2 font-semibold text-right">
                      Reports
                    </th>
                    <th className="px-3 py-2 font-semibold text-right">
                      NO Flags
                    </th>
                    <th className="px-3 py-2 font-semibold text-right">
                      Problem Rate
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topAreas.map((row) => (
                    <tr key={row.area}>
                      <td className="px-3 py-2 font-medium text-brand-ink">
                        {row.area}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-600">
                        {row.total_feedback}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-red-600">
                        {row.no_count}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span
                          className={cn(
                            "inline-block rounded-full px-2 py-0.5 font-bold",
                            row.problem_rate >= 60
                              ? "bg-red-100 text-red-800"
                              : row.problem_rate >= 30
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                          )}
                        >
                          {row.problem_rate}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
