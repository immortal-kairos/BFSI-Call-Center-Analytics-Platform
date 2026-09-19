"use client";

import { useEffect, useState, useCallback } from "react";
import {
    getDashboardKPIs,
    getCalls,
} from "@/lib/api";
import type { DashboardKPIs, CallAnalysis } from "@/lib/types";
import KPICards from "@/components/KPICards";
import ErrorBanner from "@/components/ErrorBanner";
import {
    SentimentPieChart,
    DistributionBarChart,
} from "@/components/Charts";
import CallTable from "@/components/CallTable";

export default function DashboardPage() {
    const [kpis, setKpis] = useState<DashboardKPIs | null>(null);
    const [calls, setCalls] = useState<CallAnalysis[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<unknown>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [kpiData, callData] = await Promise.all([
                getDashboardKPIs().catch(() => null),
                getCalls(),
            ]);
            setKpis(kpiData);
            setCalls(Array.isArray(callData) ? callData : []);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    if (loading) return <LoadingSkeleton />;
    if (error) return <ErrorBanner error={error} onRetry={load} title="Dashboard Load Error" />;

    const kpiCards = [
        {
            title: "Total Calls Analyzed",
            value: kpis?.total_calls ?? calls.length ?? 0,
            subtitle: "All time",
            color: "blue" as const,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
            ),
        },
        {
            title: "Avg CSAT Score",
            value: kpis?.avg_csat?.toFixed(1) ?? "N/A",
            subtitle: "out of 5.0",
            color: "green" as const,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
            ),
        },
        {
            title: "Avg Compliance",
            value: `${kpis?.avg_compliance?.toFixed(1) ?? "N/A"}%`,
            subtitle: "Golden Journey",
            color: "purple" as const,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
            ),
        },
        {
            title: "SOP Violations",
            value: kpis?.total_sop_violations ?? 0,
            subtitle: `${calls.length} calls checked`,
            color: "red" as const,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
            ),
        },
    ];

    const sentimentData =
        kpis?.sentiment_distribution?.map((s) => ({
            name: s.sentiment,
            value: s.count,
        })) ?? [];

    const callTypeData =
        kpis?.call_type_distribution?.map((c) => ({
            name: c.call_type,
            count: c.count,
        })) ?? [];

    const intentData =
        kpis?.intent_distribution?.map((i) => ({
            name: i.intent,
            count: i.count,
        })) ?? [];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
                <p className="text-sm text-slate-500 mt-1">
                    Overview of your call center analytics
                </p>
            </div>

            <KPICards cards={kpiCards} />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                    <h3 className="text-sm font-semibold text-slate-700 mb-4">
                        Sentiment Distribution
                    </h3>
                    {sentimentData.length > 0 ? (
                        <SentimentPieChart data={sentimentData} />
                    ) : (
                        <EmptyChart message="No sentiment data available" />
                    )}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                    <h3 className="text-sm font-semibold text-slate-700 mb-4">
                        Calls by Type
                    </h3>
                    {callTypeData.length > 0 ? (
                        <DistributionBarChart data={callTypeData} color="#6366f1" />
                    ) : (
                        <EmptyChart message="No call type data available" />
                    )}
                </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-700 mb-4">
                    Intent Distribution
                </h3>
                {intentData.length > 0 ? (
                    <DistributionBarChart data={intentData} color="#3b82f6" />
                ) : (
                    <EmptyChart message="No intent data available" />
                )}
            </div>

            {calls.length > 0 && (
                <div>
                    <h3 className="text-sm font-semibold text-slate-700 mb-4">Recent Calls</h3>
                    <CallTable calls={calls.slice(0, 10)} compact />
                </div>
            )}
        </div>
    );
}

function LoadingSkeleton() {
    return (
        <div className="space-y-6 animate-pulse">
            <div className="h-8 w-48 bg-slate-200 rounded" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-28 bg-slate-200 rounded-xl" />
                ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="h-80 bg-slate-200 rounded-xl" />
                <div className="h-80 bg-slate-200 rounded-xl" />
            </div>
        </div>
    );
}

function EmptyChart({ message }: { message: string }) {
    return (
        <div className="flex items-center justify-center h-[200px] text-slate-400 text-sm">
            {message}
        </div>
    );
}