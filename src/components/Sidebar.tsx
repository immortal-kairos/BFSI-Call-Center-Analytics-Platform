"use client";

import { useEffect, useState } from "react";
import { Link, usePathname } from "@/lib/router";
import { checkBackendStatus, type BackendStatus } from "@/lib/api";

function Icon({ d, className = "w-5 h-5" }: { d: string; className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d={d} />
        </svg>
    );
}

const navItems = [
    { href: "/", label: "Dashboard", d: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
    { href: "/upload", label: "Upload Call", d: "M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" },
    { href: "/calls", label: "Call Explorer", d: "M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" },
    { href: "/agents", label: "Agent Performance", d: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" },
    { href: "/compliance", label: "Compliance", d: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" },
    { href: "/intents", label: "Intent Analysis", d: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" },
    { href: "/logs", label: "Backend Logs", d: "M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" },
];

const statusConfig: Record<BackendStatus, { color: string; label: string; pulse: boolean }> = {
    connected: { color: "bg-green-500", label: "Backend Connected", pulse: false },
    disconnected: { color: "bg-red-500", label: "Backend Offline", pulse: true },
    error: { color: "bg-amber-500", label: "Backend Error (500)", pulse: true },
    checking: { color: "bg-slate-500", label: "Checking...", pulse: true },
};

export default function Sidebar() {
    const pathname = usePathname();
    const [status, setStatus] = useState<BackendStatus>("checking");

    useEffect(() => {
        let cancelled = false;

        async function probe() {
            if (cancelled) return;
            const s = await checkBackendStatus();
            if (!cancelled) setStatus(s);
        }

        probe();
        const interval = setInterval(probe, 15000);
        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, []);

    const st = statusConfig[status];

    return (
        <aside className="fixed left-0 top-0 h-full w-[260px] bg-[#0f172a] text-white flex flex-col z-50">
            <div className="px-6 py-5 border-b border-white/10">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center">
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                    </div>
                    <div>
                        <h1 className="text-sm font-semibold tracking-tight">BFSI Analytics</h1>
                        <p className="text-[10px] text-slate-400">Post-Call Center Platform</p>
                    </div>
                </div>
            </div>

            <nav className="flex-1 py-4 space-y-1 px-3 overflow-y-auto">
                {navItems.map((item) => {
                    const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                    return (
                        <Link key={item.href} href={item.href}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${active ? "bg-blue-500/15 text-blue-400" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                                }`}>
                            <Icon d={item.d} />
                            {item.label}
                        </Link>
                    );
                })}
            </nav>

            <div className="px-6 py-4 border-t border-white/10">
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="relative flex h-2.5 w-2.5">
                        {st.pulse && (
                            <span className={`absolute inline-flex h-full w-full rounded-full ${st.color} opacity-75 animate-ping`} />
                        )}
                        <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${st.color}`} />
                    </span>
                    {st.label}
                </div>
                <p className="text-[10px] text-slate-600 mt-1">v2.0.0 • MP3 upload + logs</p>
            </div>
        </aside>
    );
}