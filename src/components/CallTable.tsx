"use client";

import { useState } from "react";
import type { CallAnalysis } from "@/lib/types";

function SentimentBadge({ sentiment }: { sentiment: string }) {
    const colors: Record<string, string> = {
        Positive: "bg-emerald-100 text-emerald-700",
        Negative: "bg-red-100 text-red-700",
        Neutral: "bg-blue-100 text-blue-700",
        Mixed: "bg-amber-100 text-amber-700",
    };
    return (
        <span
            className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors[sentiment] || "bg-gray-100 text-gray-700"
                }`}
        >
            {sentiment}
        </span>
    );
}

function ScoreBar({
    value,
    max = 100,
    color = "blue",
}: {
    value: number;
    max?: number;
    color?: string;
}) {
    const pct = Math.min((value / max) * 100, 100);
    const barColors: Record<string, string> = {
        blue: "bg-blue-500",
        green: "bg-emerald-500",
        red: "bg-red-500",
        amber: "bg-amber-500",
    };
    return (
        <div className="flex items-center gap-2">
            <div className="w-20 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div
                    className={`h-full rounded-full ${barColors[color]}`}
                    style={{ width: `${pct}%` }}
                />
            </div>
            <span className="text-xs text-slate-500 w-10 text-right">
                {typeof value === "number" ? value.toFixed(1) : value}
            </span>
        </div>
    );
}

function ComplianceBadge({ pct }: { pct: number }) {
    const color =
        pct >= 80 ? "green" : pct >= 60 ? "amber" : "red";
    const colors: Record<string, string> = {
        green: "text-emerald-600",
        amber: "text-amber-600",
        red: "text-red-600",
    };
    return (
        <span
            className={`text-sm font-semibold ${colors[color]}`}
        >
            {pct.toFixed(1)}%
        </span>
    );
}

function getNestedValue(obj: any, key: string): any {
    return key.split(".").reduce((o, k) => (o ? o[k] : null), obj);
}

export default function CallTable({
    calls,
    onSelect,
    compact = false,
}: {
    calls: CallAnalysis[];
    onSelect?: (call: CallAnalysis) => void;
    compact?: boolean;
}) {
    const [search, setSearch] = useState("");
    const [sortKey, setSortKey] = useState("call_id");
    const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const filtered = calls.filter(
        (c) =>
            c.call_id.toLowerCase().includes(search.toLowerCase()) ||
            c.intent.detected_intent
                .toLowerCase()
                .includes(search.toLowerCase()) ||
            c.compliance.call_type
                .toLowerCase()
                .includes(search.toLowerCase())
    );

    const sorted = [...filtered].sort((a, b) => {
        const aVal = getNestedValue(a, sortKey);
        const bVal = getNestedValue(b, sortKey);
        if (typeof aVal === "number" && typeof bVal === "number") {
            return sortDir === "asc" ? aVal - bVal : bVal - aVal;
        }
        return sortDir === "asc"
            ? String(aVal).localeCompare(String(bVal))
            : String(bVal).localeCompare(String(aVal));
    });

    function toggleSort(key: string) {
        if (sortKey === key) {
            setSortDir(sortDir === "asc" ? "desc" : "asc");
        } else {
            setSortKey(key);
            setSortDir("asc");
        }
    }

    const SortHeader = ({
        label,
        field,
    }: {
        label: string;
        field: string;
    }) => (
        <th
            className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-700 select-none"
            onClick={() => toggleSort(field)}
        >
            {label}{" "}
            {sortKey === field ? (sortDir === "asc" ? "\u2191" : "\u2193") : ""}
        </th>
    );

    return (
        <div>
            {!compact && (
                <div className="mb-4">
                    <input
                        type="text"
                        placeholder="Search by Call ID, Intent, or Call Type..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full max-w-md px-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                </div>
            )}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-slate-50 border-b border-slate-200">
                            <tr>
                                <SortHeader label="Call ID" field="call_id" />
                                <SortHeader
                                    label="Intent"
                                    field="intent.detected_intent"
                                />
                                <SortHeader
                                    label="Call Type"
                                    field="compliance.call_type"
                                />
                                <SortHeader
                                    label="Sentiment"
                                    field="sentiment.overall_score"
                                />
                                <SortHeader
                                    label="CSAT"
                                    field="kpis.customer_satisfaction_score"
                                />
                                <SortHeader
                                    label="Compliance"
                                    field="compliance.overall_compliance"
                                />
                                <SortHeader
                                    label="Quality"
                                    field="quality_score"
                                />
                                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                    Violations
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {sorted.map((call) => (
                                <CallRow
                                    key={call.call_id}
                                    call={call}
                                    isExpanded={expandedId === call.call_id}
                                    onToggle={() => {
                                        const newId =
                                            expandedId === call.call_id
                                                ? null
                                                : call.call_id;
                                        setExpandedId(newId);
                                        if (newId && onSelect) onSelect(call);
                                    }}
                                />
                            ))}
                        </tbody>
                    </table>
                </div>
                {sorted.length === 0 && (
                    <div className="text-center py-12 text-slate-400">
                        {calls.length === 0
                            ? "No calls analyzed yet. Use the backend API to analyze calls."
                            : "No calls match your search."}
                    </div>
                )}
            </div>
        </div>
    );
}

function CallRow({
    call,
    isExpanded,
    onToggle,
}: {
    call: CallAnalysis;
    isExpanded: boolean;
    onToggle: () => void;
}) {
    const scoreColor = (v: number, thresholds: [number, number]) =>
        v >= thresholds[1]
            ? "green"
            : v >= thresholds[0]
                ? "amber"
                : "red";

    return (
        <>
            <tr
                className={`hover:bg-slate-50 transition-colors cursor-pointer ${isExpanded ? "bg-blue-50/30" : ""
                    }`}
                onClick={onToggle}
            >
                <td className="px-4 py-3 text-sm font-mono font-medium text-blue-600">
                    {call.call_id}
                </td>
                <td className="px-4 py-3 text-sm text-slate-700">
                    {call.intent.detected_intent}
                </td>
                <td className="px-4 py-3 text-sm text-slate-600">
                    {call.compliance.call_type}
                </td>
                <td className="px-4 py-3">
                    <SentimentBadge
                        sentiment={call.sentiment.overall_sentiment}
                    />
                </td>
                <td className="px-4 py-3">
                    <ScoreBar
                        value={call.kpis.customer_satisfaction_score}
                        max={5}
                        color={scoreColor(
                            call.kpis.customer_satisfaction_score,
                            [3, 4]
                        )}
                    />
                </td>
                <td className="px-4 py-3">
                    <ComplianceBadge
                        pct={call.compliance.overall_compliance}
                    />
                </td>
                <td className="px-4 py-3">
                    <ScoreBar
                        value={call.quality_score}
                        color={scoreColor(call.quality_score, [50, 75])}
                    />
                </td>
                <td className="px-4 py-3 text-sm">
                    <span
                        className={`font-medium ${call.sop.violations_count > 0
                                ? "text-red-600"
                                : "text-emerald-600"
                            }`}
                    >
                        {call.sop.violations_count}
                    </span>
                </td>
            </tr>
            {isExpanded && (
                <tr>
                    <td colSpan={8} className="px-6 py-4 bg-slate-50/50">
                        <CallDetail call={call} />
                    </td>
                </tr>
            )}
        </>
    );
}

function CallDetail({ call }: { call: CallAnalysis }) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Summary */}
            <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-2">
                    Executive Summary
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                    {call.summary.executive_summary}
                </p>
                {call.summary.key_points.length > 0 && (
                    <div className="mt-3">
                        <h5 className="text-xs font-semibold text-slate-500 mb-1">
                            Key Points
                        </h5>
                        <ul className="list-disc list-inside text-xs text-slate-600 space-y-1">
                            {call.summary.key_points.map((p, i) => (
                                <li key={i}>{p}</li>
                            ))}
                        </ul>
                    </div>
                )}
                {call.summary.action_items.length > 0 && (
                    <div className="mt-3">
                        <h5 className="text-xs font-semibold text-slate-500 mb-1">
                            Action Items
                        </h5>
                        <ul className="list-disc list-inside text-xs text-slate-600 space-y-1">
                            {call.summary.action_items.map((a, i) => (
                                <li key={i}>{a}</li>
                            ))}
                        </ul>
                    </div>
                )}
                {call.summary.customer_concerns.length > 0 && (
                    <div className="mt-3">
                        <h5 className="text-xs font-semibold text-slate-500 mb-1">
                            Customer Concerns
                        </h5>
                        <ul className="list-disc list-inside text-xs text-red-600 space-y-1">
                            {call.summary.customer_concerns.map((c, i) => (
                                <li key={i}>{c}</li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            {/* KPIs Grid */}
            <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-2">
                    Call KPIs
                </h4>
                <div className="grid grid-cols-2 gap-3">
                    <KpiBox
                        label="Handle Time"
                        value={`${Math.floor(call.kpis.avg_handle_time / 60)}m ${call.kpis.avg_handle_time % 60}s`}
                    />
                    <KpiBox
                        label="Hold Count"
                        value={String(call.kpis.hold_count)}
                    />
                    <KpiBox
                        label="Transfers"
                        value={String(call.kpis.transfer_count)}
                    />
                    <KpiBox
                        label="Escalations"
                        value={String(call.kpis.escalation_count)}
                    />
                    <KpiBox
                        label="FCR"
                        value={call.kpis.first_call_resolution ? "Yes" : "No"}
                    />
                    <KpiBox
                        label="CSAT Score"
                        value={`${call.kpis.customer_satisfaction_score}/5`}
                    />
                </div>
            </div>

            {/* Journey Steps */}
            <div className="md:col-span-2">
                <h4 className="text-sm font-semibold text-slate-700 mb-2">
                    Golden Journey Compliance (
                    {call.compliance.overall_compliance.toFixed(1)}%)
                </h4>
                <div className="flex flex-wrap gap-2">
                    {call.compliance.journey_steps.map((step, i) => {
                        const statusColor =
                            step.status === "Compliant"
                                ? "bg-emerald-100 text-emerald-700"
                                : step.status === "Partially Compliant"
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-red-100 text-red-700";
                        const icon =
                            step.status === "Compliant"
                                ? "\u2713"
                                : step.status === "Partially Compliant"
                                    ? "~"
                                    : "\u2717";
                        return (
                            <div
                                key={i}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${statusColor}`}
                            >
                                <span>{icon}</span>
                                {step.step_name}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* SOP Violations */}
            {call.sop.violations.length > 0 && (
                <div className="md:col-span-2">
                    <h4 className="text-sm font-semibold text-red-600 mb-2">
                        SOP Violations ({call.sop.violations_count})
                    </h4>
                    <div className="space-y-2">
                        {call.sop.violations.map((v, i) => (
                            <div
                                key={i}
                                className="bg-white rounded-lg p-3 border border-red-200"
                            >
                                <div className="flex items-center gap-2">
                                    <span
                                        className={`px-2 py-0.5 rounded text-xs font-medium ${v.severity === "High"
                                                ? "bg-red-100 text-red-700"
                                                : v.severity === "Medium"
                                                    ? "bg-amber-100 text-amber-700"
                                                    : "bg-blue-100 text-blue-700"
                                            }`}
                                    >
                                        {v.severity}
                                    </span>
                                    <span className="text-sm font-medium text-slate-800">
                                        {v.rule_name}
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-1">
                                    {v.description}
                                </p>
                                <p className="text-xs text-blue-600 mt-1">
                                    Action: {v.corrective_action}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function KpiBox({ label, value }: { label: string; value: string }) {
    return (
        <div className="bg-white rounded-lg p-3 border border-slate-200">
            <p className="text-xs text-slate-400">{label}</p>
            <p className="text-lg font-bold text-slate-800">{value}</p>
        </div>
    );
}