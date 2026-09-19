"use client";

import { useEffect, useState, useCallback } from "react";
import { getCalls } from "@/lib/api";
import type { CallAnalysis } from "@/lib/types";
import CallTable from "@/components/CallTable";
import ErrorBanner from "@/components/ErrorBanner";

export default function CallsPage() {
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
                <div className="h-96 bg-slate-200 rounded-xl" />
            </div>
        );
    }

    if (error) {
        return <ErrorBanner error={error} onRetry={load} title="Calls Load Error" />;
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Call Explorer</h1>
                    <p className="text-sm text-slate-500 mt-1">{calls.length} calls analyzed</p>
                </div>
            </div>
            <CallTable calls={calls} />
        </div>
    );
}