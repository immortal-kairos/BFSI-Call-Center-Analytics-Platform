"use client";

import { useEffect, useState } from "react";

interface LogEntry {
    timestamp: string;
    level: string;
    message: string;
    endpoint?: string;
    method?: string;
    request_id?: string;
}

interface LogsResponse {
    logs: LogEntry[];
    total: number;
}

interface LogsSummary {
    total?: number;
    counts?: Record<string, number>;
    [k: string]: unknown;
}

interface ConnectivityPair {
    request_id?: string;
    method?: string;
    endpoint?: string;
    status_code?: number;
    duration_ms?: number;
    client_ip?: string;
    start_timestamp?: string;
    end_timestamp?: string;
    started_at?: string;
    ended_at?: string;
    start_time?: string;
    end_time?: string;
}

interface ConnectivityResponse {
    pairs: ConnectivityPair[];
    total: number;
}

type Tab = "all" | "connectivity";

export default function LogsPage() {
    const [tab, setTab] = useState<Tab>("all");
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [summary, setSummary] = useState<LogsSummary | null>(null);
    const [conn, setConn] = useState<ConnectivityPair[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [levelFilter, setLevelFilter] = useState<string>("");

    const loadAll = async () => {
        setLoading(true);
        setError(null);
        try {
            const url = levelFilter
                ? `/api/logs?level=${encodeURIComponent(levelFilter)}&limit=500`
                : `/api/logs?limit=500`;
            const [logsRes, sumRes] = await Promise.all([
                fetch(url).then((r) => r.json() as Promise<LogsResponse | LogEntry[]>),
                fetch("/api/logs/summary").then((r) => r.json() as Promise<LogsSummary>),
            ]);
            const logsArr = Array.isArray(logsRes) ? logsRes : logsRes.logs || [];
            setLogs(logsArr);
            setSummary(sumRes);
        } catch (e: any) {
            setError(e?.message || "Failed to load logs");
        } finally {
            setLoading(false);
        }
    };

    const loadConn = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/logs/connectivity?limit=200");
            const data = (await res.json()) as ConnectivityResponse | ConnectivityPair[];
            const arr = Array.isArray(data) ? data : data.pairs || [];
            setConn(arr);
        } catch (e: any) {
            setError(e?.message || "Failed to load connectivity logs");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (tab === "all") loadAll();
        else loadConn();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab, levelFilter]);

    const levelColor = (lvl: string) => {
        const m: Record<string, string> = {
            DEBUG: "bg-gray-100 text-gray-700",
            INFO: "bg-blue-100 text-blue-700",
            WARN: "bg-yellow-100 text-yellow-800",
            ERROR: "bg-red-100 text-red-700",
            CRITICAL: "bg-red-200 text-red-900",
        };
        return m[lvl] || "bg-gray-100 text-gray-700";
    };

    const getCount = (lv: string) => summary?.counts?.[lv] ?? 0;

    const getStartTs = (p: ConnectivityPair) =>
        p.start_timestamp || p.started_at || p.start_time || "—";
    const getEndTs = (p: ConnectivityPair) =>
        p.end_timestamp || p.ended_at || p.end_time || null;

    return (
        <div className="p-6 max-w-6xl mx-auto">
            <h1 className="text-2xl font-bold mb-2">Backend Logs</h1>
            <p className="text-sm text-gray-500 mb-4">
                Server-side logs and frontend-backend connectivity traces.
            </p>

            <div className="flex gap-2 mb-4 border-b">
                <button
                    onClick={() => setTab("all")}
                    className={`px-4 py-2 text-sm font-medium ${tab === "all" ? "border-b-2 border-blue-600 text-blue-600" : "text-gray-500"
                        }`}
                >
                    All Logs
                </button>
                <button
                    onClick={() => setTab("connectivity")}
                    className={`px-4 py-2 text-sm font-medium ${tab === "connectivity" ? "border-b-2 border-blue-600 text-blue-600" : "text-gray-500"
                        }`}
                >
                    Connectivity
                </button>
            </div>

            {summary && tab === "all" && (
                <div className="grid grid-cols-5 gap-2 mb-4 text-center">
                    {(["DEBUG", "INFO", "WARN", "ERROR", "CRITICAL"] as const).map((lv) => (
                        <div key={lv} className={`p-2 rounded ${levelColor(lv)}`}>
                            <div className="text-lg font-bold">{getCount(lv)}</div>
                            <div className="text-xs">{lv}</div>
                        </div>
                    ))}
                </div>
            )}

            {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700 mb-4">
                    {error}
                </div>
            )}

            {tab === "all" && (
                <div className="mb-3 flex gap-2 items-center">
                    <span className="text-sm text-gray-500">Filter:</span>
                    {["", "INFO", "WARN", "ERROR"].map((lv) => (
                        <button
                            key={lv || "all"}
                            onClick={() => setLevelFilter(lv)}
                            className={`px-2 py-1 text-xs rounded ${levelFilter === lv ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700"
                                }`}
                        >
                            {lv || "All"}
                        </button>
                    ))}
                    <button
                        onClick={loadAll}
                        className="ml-auto px-3 py-1 text-xs bg-gray-100 rounded hover:bg-gray-200"
                    >
                        Refresh
                    </button>
                </div>
            )}

            {tab === "connectivity" && (
                <div className="mb-3 flex justify-end">
                    <button
                        onClick={loadConn}
                        className="px-3 py-1 text-xs bg-gray-100 rounded hover:bg-gray-200"
                    >
                        Refresh
                    </button>
                </div>
            )}

            {loading ? (
                <div className="text-sm text-gray-500">Loading...</div>
            ) : tab === "all" ? (
                <div className="border rounded divide-y text-xs">
                    {logs.length === 0 && (
                        <div className="p-4 text-gray-500 text-center">No logs found.</div>
                    )}
                    {logs.map((log, i) => (
                        <div key={i} className="p-2 flex gap-2 items-start hover:bg-gray-50">
                            <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${levelColor(log.level)}`}
                            >
                                {log.level}
                            </span>
                            <span className="text-gray-400 font-mono w-40 shrink-0">{log.timestamp}</span>
                            {log.endpoint && (
                                <span className="text-blue-600 font-mono w-48 shrink-0 truncate">
                                    {log.method} {log.endpoint}
                                </span>
                            )}
                            <span className="flex-1 break-all">{log.message}</span>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="border rounded divide-y text-xs">
                    {conn.length === 0 && (
                        <div className="p-4 text-gray-500 text-center">No connectivity pairs yet.</div>
                    )}
                    {conn.map((p, i) => (
                        <div key={i} className="p-3">
                            <div className="flex items-center gap-2 mb-1">
                                <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${p.status_code && p.status_code < 400
                                            ? "bg-green-100 text-green-700"
                                            : "bg-red-100 text-red-700"
                                        }`}
                                >
                                    {p.status_code ?? "—"}
                                </span>
                                <span className="font-mono text-blue-600">
                                    {p.method} {p.endpoint}
                                </span>
                                <span className="text-gray-400 ml-auto">
                                    {p.duration_ms != null ? `${p.duration_ms} ms` : "pending"}
                                </span>
                            </div>
                            <div className="text-gray-500 font-mono">
                                <div>Started: {getStartTs(p)}</div>
                                {getEndTs(p) && <div>Ended: {getEndTs(p)}</div>}
                                {p.client_ip && <div>IP: {p.client_ip}</div>}
                                {p.request_id && <div className="truncate">Request ID: {p.request_id}</div>}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}