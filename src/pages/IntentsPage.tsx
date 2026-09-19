"use client";

import { useEffect, useState, useCallback } from "react";
import { getCalls } from "@/lib/api";
import type { CallAnalysis } from "@/lib/types";
import { DistributionBarChart, HorizontalBarChart } from "@/components/Charts";
import ErrorBanner from "@/components/ErrorBanner";

export default function IntentsPage() {
    const [calls, setCalls] = useState<CallAnalysis[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<unknown>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await getCalls();
            setCalls(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    if (loading) {
        return (
            <div className="space-y-4 animate-pulse">
                <div className="h-8 w-64 bg-slate-200 rounded" />
                <div className="h-80 bg-slate-200 rounded-xl" />
            </div>
        );
    }

    if (error) {
        return <ErrorBanner error={error} onRetry={load} title="Intent Data Load Error" />;
    }

    const intentMap: Record<string, { count: number; csatSum: number; confSum: number; sentimentMap: Record<string, number> }> = {};
    calls.forEach((c) => {
        const intent = c.intent.detected_intent;
        if (!intentMap[intent]) intentMap[intent] = { count: 0, csatSum: 0, confSum: 0, sentimentMap: {} };
        intentMap[intent].count += 1;
        intentMap[intent].csatSum += c.kpis.customer_satisfaction_score;
        intentMap[intent].confSum += c.intent.confidence;
        const sent = c.sentiment.overall_sentiment;
        intentMap[intent].sentimentMap[sent] = (intentMap[intent].sentimentMap[sent] || 0) + 1;
    });

    const intentData = Object.entries(intentMap)
        .map(([intent, d]) => ({
            name: intent,
            count: d.count,
            avgCSAT: parseFloat((d.csatSum / d.count).toFixed(1)),
            avgConf: parseFloat(((d.confSum / d.count) * 100).toFixed(0)),
            dominantSentiment: Object.entries(d.sentimentMap).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "N/A",
        }))
        .sort((a, b) => b.count - a.count);

    const topIntents = intentData.slice(0, 5);
    const uniqueIntents = intentData.length;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Intent Analysis</h1>
                <p className="text-sm text-slate-500 mt-1">{uniqueIntents} unique intents detected across {calls.length} calls</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                    <h3 className="text-sm font-semibold text-slate-700 mb-4">Intent Frequency</h3>
                    {intentData.length > 0 ? (
                        <HorizontalBarChart data={intentData.map((i) => ({ name: i.name, value: i.count }))} color="#3b82f6" />
                    ) : (
                        <div className="flex items-center justify-center h-[200px] text-slate-400 text-sm">No intent data</div>
                    )}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                    <h3 className="text-sm font-semibold text-slate-700 mb-4">CSAT by Intent</h3>
                    {intentData.length > 0 ? (
                        <HorizontalBarChart data={intentData.map((i) => ({ name: i.name.length > 20 ? i.name.substring(0, 20) + "..." : i.name, value: i.avgCSAT }))} color="#22c55e" />
                    ) : (
                        <div className="flex items-center justify-center h-[200px] text-slate-400 text-sm">No CSAT data</div>
                    )}
                </div>
            </div>

            {topIntents.length > 0 && (
                <div>
                    <h3 className="text-sm font-semibold text-slate-700 mb-3">Top Intents</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        {topIntents.map((intent, idx) => (
                            <div key={intent.name} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm relative overflow-hidden">
                                <div className="absolute top-2 right-3 text-4xl font-black text-slate-100">#{idx + 1}</div>
                                <h4 className="text-sm font-semibold text-slate-800 truncate pr-8">{intent.name}</h4>
                                <p className="text-2xl font-bold text-blue-600 mt-1">{intent.count}</p>
                                <p className="text-xs text-slate-400">calls</p>
                                <div className="mt-3 space-y-1.5">
                                    <div className="flex justify-between text-xs">
                                        <span className="text-slate-500">Avg CSAT</span>
                                        <span className="font-medium text-slate-700">{intent.avgCSAT}/5</span>
                                    </div>
                                    <div className="flex justify-between text-xs">
                                        <span className="text-slate-500">Confidence</span>
                                        <span className="font-medium text-slate-700">{intent.avgConf}%</span>
                                    </div>
                                    <div className="flex justify-between text-xs">
                                        <span className="text-slate-500">Top Sentiment</span>
                                        <span className={`font-medium ${intent.dominantSentiment === "Positive" ? "text-emerald-600" : intent.dominantSentiment === "Negative" ? "text-red-600" : "text-blue-600"
                                            }`}>{intent.dominantSentiment}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-700 mb-4">All Intents Breakdown</h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-slate-200">
                                <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Intent</th>
                                <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Count</th>
                                <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">% of Total</th>
                                <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Avg CSAT</th>
                                <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Avg Confidence</th>
                                <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Dominant Sentiment</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {intentData.map((intent) => (
                                <tr key={intent.name} className="hover:bg-slate-50">
                                    <td className="px-4 py-2 font-medium text-slate-800">{intent.name}</td>
                                    <td className="px-4 py-2 text-slate-600 font-medium">{intent.count}</td>
                                    <td className="px-4 py-2 text-slate-600">{calls.length > 0 ? ((intent.count / calls.length) * 100).toFixed(1) : 0}%</td>
                                    <td className="px-4 py-2 text-slate-600">{intent.avgCSAT}</td>
                                    <td className="px-4 py-2 text-slate-600">{intent.avgConf}%</td>
                                    <td className="px-4 py-2">
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${intent.dominantSentiment === "Positive" ? "bg-emerald-100 text-emerald-700" : intent.dominantSentiment === "Negative" ? "bg-red-100 text-red-700" : intent.dominantSentiment === "Mixed" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"
                                            }`}>{intent.dominantSentiment}</span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}