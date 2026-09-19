"use client";

import { useEffect, useState, useCallback } from "react";
import { getCalls } from "@/lib/api";
import type { CallAnalysis } from "@/lib/types";
import { HorizontalBarChart, DistributionBarChart } from "@/components/Charts";
import ErrorBanner from "@/components/ErrorBanner";

export default function CompliancePage() {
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
                <div className="grid grid-cols-3 gap-4">
                    {[...Array(3)].map((_, i) => (
                        <div key={i} className="h-32 bg-slate-200 rounded-xl" />
                    ))}
                </div>
                <div className="h-80 bg-slate-200 rounded-xl" />
            </div>
        );
    }

    if (error) {
        return <ErrorBanner error={error} onRetry={load} title="Compliance Data Load Error" />;
    }

    const byType: Record<string, { sum: number; count: number; violations: number }> = {};
    calls.forEach((c) => {
        const t = c.compliance.call_type;
        if (!byType[t]) byType[t] = { sum: 0, count: 0, violations: 0 };
        byType[t].sum += c.compliance.overall_compliance;
        byType[t].count += 1;
        byType[t].violations += c.sop.violations_count;
    });
    const typeData = Object.entries(byType).map(([type, d]) => ({
        name: type,
        value: parseFloat((d.sum / d.count).toFixed(1)),
        violations: d.violations,
        count: d.count,
    }));

    const allViolations = calls.flatMap((c) =>
        c.sop.violations.map((v) => ({ ...v, call_id: c.call_id }))
    );

    const severityCounts = allViolations.reduce(
        (acc, v) => { acc[v.severity] = (acc[v.severity] || 0) + 1; return acc; },
        {} as Record<string, number>
    );

    const avgCompliance = calls.length > 0
        ? (calls.reduce((s, c) => s + c.compliance.overall_compliance, 0) / calls.length).toFixed(1)
        : "0";

    const totalViolations = calls.reduce((s, c) => s + c.sop.violations_count, 0);
    const cleanCalls = calls.filter((c) => c.sop.violations_count === 0).length;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Compliance Center</h1>
                <p className="text-sm text-slate-500 mt-1">Golden Journey & SOP monitoring</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                    <p className="text-sm text-slate-500">Avg Compliance Rate</p>
                    <p className="text-3xl font-bold text-blue-600 mt-1">{avgCompliance}%</p>
                    <p className="text-xs text-slate-400 mt-1">across {calls.length} calls</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                    <p className="text-sm text-slate-500">Total SOP Violations</p>
                    <p className="text-3xl font-bold text-red-600 mt-1">{totalViolations}</p>
                    <div className="flex gap-2 mt-2 flex-wrap">
                        {Object.entries(severityCounts).map(([sev, count]) => (
                            <span key={sev} className={`text-xs font-medium px-2 py-0.5 rounded-full ${sev === "High" ? "bg-red-100 text-red-700" : sev === "Medium" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"
                                }`}>
                                {sev}: {count}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                    <p className="text-sm text-slate-500">Calls with Zero Violations</p>
                    <p className="text-3xl font-bold text-emerald-600 mt-1">{cleanCalls}</p>
                    <p className="text-xs text-slate-400 mt-1">
                        {calls.length > 0 ? ((cleanCalls / calls.length) * 100).toFixed(0) : 0}% of total calls
                    </p>
                </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-700 mb-4">Compliance by Call Type</h3>
                {typeData.length > 0 ? (
                    <HorizontalBarChart data={typeData} yKey="value" color="#6366f1" />
                ) : (
                    <div className="flex items-center justify-center h-[200px] text-slate-400 text-sm">No data available</div>
                )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-700 mb-4">Violations by Call Type</h3>
                {typeData.length > 0 ? (
                    <DistributionBarChart data={typeData.map((d) => ({ name: d.name, count: d.violations }))} color="#ef4444" />
                ) : (
                    <div className="flex items-center justify-center h-[200px] text-slate-400 text-sm">No violations data</div>
                )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-700 mb-4">SOP Violations Detail</h3>
                {allViolations.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-slate-200">
                                    <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Call ID</th>
                                    <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Rule</th>
                                    <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Severity</th>
                                    <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Description</th>
                                    <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Corrective Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {allViolations.map((v, i) => (
                                    <tr key={i} className="hover:bg-slate-50">
                                        <td className="px-4 py-2 font-mono text-blue-600 text-xs">{v.call_id}</td>
                                        <td className="px-4 py-2 font-medium text-slate-800">{v.rule_name}</td>
                                        <td className="px-4 py-2">
                                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${v.severity === "High" ? "bg-red-100 text-red-700" : v.severity === "Medium" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"
                                                }`}>{v.severity}</span>
                                        </td>
                                        <td className="px-4 py-2 text-slate-600 max-w-xs truncate">{v.description}</td>
                                        <td className="px-4 py-2 text-blue-600 text-xs">{v.corrective_action}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="flex items-center justify-center h-[100px] text-slate-400 text-sm">No SOP violations found - great job!</div>
                )}
            </div>
        </div>
    );
}