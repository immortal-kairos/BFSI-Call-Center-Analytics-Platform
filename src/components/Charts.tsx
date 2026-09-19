"use client";

import {
    PieChart,
    Pie,
    Cell,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from "recharts";

const COLORS = [
    "#22c55e",
    "#3b82f6",
    "#ef4444",
    "#f59e0b",
    "#8b5cf6",
    "#06b6d4",
    "#ec4899",
    "#14b8a6",
    "#f97316",
    "#6366f1",
];

export function SentimentPieChart({
    data,
}: {
    data: { name: string; value: number }[];
}) {
    return (
        <ResponsiveContainer width="100%" height={280}>
            <PieChart>
                <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, percent }: { name?: string; percent?: number }) =>
                        `${name ?? ""} (${((percent ?? 0) * 100).toFixed(0)}%)`
                    }
                >
                    {data.map((_, index) => (
                        <Cell
                            key={`cell-${index}`}
                            fill={COLORS[index % COLORS.length]}
                        />
                    ))}
                </Pie>
                <Tooltip />
                <Legend />
            </PieChart>
        </ResponsiveContainer>
    );
}

export function DistributionBarChart({
    data,
    xKey = "name",
    yKey = "count",
    color = "#3b82f6",
}: {
    data: Record<string, string | number>[];
    xKey?: string;
    yKey?: string;
    color?: string;
}) {
    return (
        <ResponsiveContainer width="100%" height={300}>
            <BarChart
                data={data}
                margin={{ top: 5, right: 20, left: 0, bottom: 60 }}
            >
                <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#e2e8f0"
                />
                <XAxis
                    dataKey={xKey}
                    tick={{ fontSize: 11 }}
                    angle={-30}
                    textAnchor="end"
                    height={70}
                />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                    contentStyle={{
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                        fontSize: "13px",
                    }}
                />
                <Bar
                    dataKey={yKey}
                    fill={color}
                    radius={[4, 4, 0, 0]}
                />
            </BarChart>
        </ResponsiveContainer>
    );
}

export function HorizontalBarChart({
    data,
    xKey = "name",
    yKey = "value",
    color = "#3b82f6",
}: {
    data: Record<string, string | number>[];
    xKey?: string;
    yKey?: string;
    color?: string;
}) {
    return (
        <ResponsiveContainer
            width="100%"
            height={Math.max(200, data.length * 45 + 40)}
        >
            <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
            >
                <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#e2e8f0"
                    horizontal={false}
                />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis
                    type="category"
                    dataKey={xKey}
                    tick={{ fontSize: 12 }}
                    width={120}
                />
                <Tooltip
                    contentStyle={{
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                        fontSize: "13px",
                    }}
                />
                <Bar
                    dataKey={yKey}
                    fill={color}
                    radius={[0, 4, 4, 0]}
                />
            </BarChart>
        </ResponsiveContainer>
    );
}