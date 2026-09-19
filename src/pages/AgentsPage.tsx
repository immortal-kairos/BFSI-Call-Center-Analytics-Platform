"use client";

import { useEffect, useState, useCallback } from "react";
import { getAgentPerformance } from "@/lib/api";
import type { AgentPerformance } from "@/lib/types";
import { DistributionBarChart, HorizontalBarChart } from "@/components/Charts";
import ErrorBanner from "@/components/ErrorBanner";

export default function AgentsPage() {
    const [agents, setAgents] = useState<AgentPerformance[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<unknown>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await getAgentPerformance();
            const list = Object.entries(data).map(([id, perf]) => ({
                ...perf,
                agent_id: id,
            }));
            setAgents(list);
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
                <div className="grid grid-cols-3 gap-4">
                    {[...Array(3)].map((_, i) => (
                        <div key={i} className="h-48 bg-slate-200 rounded-xl" />
                    ))}
                </div>
            </div>
        );
    }

    if (error) {
        return <ErrorBanner error={error} onRetry={load} title="Agent Data Load Error" />;
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Agent Performance</h1>
                <p className="text-sm text-slate-500 mt-1">{agents.length} agents tracked</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {agents.map((agent) => (
                    <div key={agent.agent_id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                                <span className="text-sm font-bold text-blue-600">
                                    {agent.agent_id.split("_").pop()?.[0]?.toUpperCase() || "A"}
                                </span>
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-slate-800">{agent.agent_id}</h3>
                                <p className="text-xs text-slate-400">{agent.total_calls} calls handled</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-slate-50 rounded-lg p-3">
                                <p className="text-xs text-slate-400">Avg CSAT</p>
                                <p className="text-lg font-bold text-emerald-600">
                                    {agent.avg_csat?.toFixed(1) ?? "N/A"}
                                    <span className="text-xs text-slate-400 font-normal">/5</span>
                                </p>
                            </div>
                            <div className="bg-slate-50 rounded-lg p-3">
                                <p className="text-xs text-slate-400">Compliance</p>
                                <p className="text-lg font-bold text-blue-600">
                                    {agent.avg_compliance?.toFixed(1) ?? "N/A"}
                                    <span className="text-xs text-slate-400 font-normal">%</span>
                                </p>
                            </div>
                            <div className="bg-slate-50 rounded-lg p-3">
                                <p className="text-xs text-slate-400">Quality Score</p>
                                <p className="text-lg font-bold text-purple-600">
                                    {agent.avg_quality_score?.toFixed(1) ?? "N/A"}
                                </p>
                            </div>
                            <div className="bg-slate-50 rounded-lg p-3">
                                <p className="text-xs text-slate-400">Avg Handle Time</p>
                                <p className="text-lg font-bold text-slate-800">
                                    {agent.avg_handle_time
                                        ? `${Math.floor(agent.avg_handle_time / 60)}m ${agent.avg_handle_time % 60}s`
                                        : "N/A"}
                                </p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {agents.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                        <h3 className="text-sm font-semibold text-slate-700 mb-4">Quality Score by Agent</h3>
                        <HorizontalBarChart
                            data={agents.map((a) => ({ name: a.agent_id, value: Math.round(a.avg_quality_score || 0) }))}
                            color="#6366f1"
                        />
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                        <h3 className="text-sm font-semibold text-slate-700 mb-4">CSAT Score by Agent</h3>
                        <HorizontalBarChart
                            data={agents.map((a) => ({ name: a.agent_id, value: parseFloat((a.avg_csat || 0).toFixed(1)) }))}
                            color="#22c55e"
                        />
                    </div>
                </div>
            )}
        </div>
    );
}