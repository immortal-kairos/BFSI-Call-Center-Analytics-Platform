"use client";

import { ApiError, type ApiErrorType } from "@/lib/api";

export default function ErrorBanner({
    error,
    onRetry,
    title,
}: {
    error: unknown;
    onRetry?: () => void;
    title?: string;
}) {
    const apiErr = error instanceof ApiError ? error : null;
    const errType: ApiErrorType = apiErr?.type ?? "unknown";
    const errMsg = apiErr?.detail ?? (error instanceof Error ? error.message : String(error));

    const config = {
        connection_refused: {
            icon: (
                <svg className="w-10 h-10 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5.636 5.636a9 9 0 1012.728 0M12 3v9" />
                </svg>
            ),
            heading: "Backend Not Reachable",
            body: "The FastAPI server on localhost:8000 is not running or is refusing connections.",
            bg: "bg-red-50",
            border: "border-red-200",
        },
        server_error: {
            icon: (
                <svg className="w-10 h-10 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
            ),
            heading: "Backend Server Error (500)",
            body: "The FastAPI server is running but returned an internal error. This usually means no call data has been analyzed yet, or there is a backend bug.",
            bg: "bg-amber-50",
            border: "border-amber-200",
        },
        client_error: {
            icon: (
                <svg className="w-10 h-10 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                </svg>
            ),
            heading: "Client Error",
            body: "The request was rejected by the backend.",
            bg: "bg-blue-50",
            border: "border-blue-200",
        },
        timeout: {
            icon: (
                <svg className="w-10 h-10 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            ),
            heading: "Request Timed Out",
            body: "The backend took too long to respond. The Groq API call may be slow.",
            bg: "bg-amber-50",
            border: "border-amber-200",
        },
        network_error: {
            icon: (
                <svg className="w-10 h-10 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                </svg>
            ),
            heading: "Network Error",
            body: "A network issue occurred while contacting the backend.",
            bg: "bg-red-50",
            border: "border-red-200",
        },
        unknown: {
            icon: (
                <svg className="w-10 h-10 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
                </svg>
            ),
            heading: "Something Went Wrong",
            body: "An unexpected error occurred.",
            bg: "bg-slate-50",
            border: "border-slate-200",
        },
    }[errType];

    return (
        <div className="flex flex-col items-center justify-center py-20">
            <div
                className={`${config.bg} border ${config.border} rounded-2xl p-8 max-w-lg w-full text-center shadow-sm`}
            >
                <div className="flex justify-center mb-4">{config.icon}</div>
                <h2 className="text-lg font-semibold text-slate-800 mb-1">
                    {title || config.heading}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                    {config.body}
                </p>

                {errType === "server_error" && (
                    <div className="mt-4 bg-white rounded-lg border border-amber-100 p-3">
                        <p className="text-[11px] font-semibold text-amber-700 mb-1 uppercase tracking-wide">
                            Debugging Steps
                        </p>
                        <ol className="text-xs text-slate-600 text-left space-y-1 list-decimal list-inside">
                            <li>Check the FastAPI terminal for the full Python traceback</li>
                            <li>If you see a division-by-zero or empty list error, run batch analysis first</li>
                            <li>Verify your GROQ_API_KEY in the .env file</li>
                            <li>Try: <code className="bg-slate-100 px-1.5 py-0.5 rounded text-[11px] font-mono">POST http://localhost:8000/api/analyze/batch</code> with your call IDs</li>
                        </ol>
                    </div>
                )}

                {errType === "connection_refused" && (
                    <div className="mt-4 bg-white rounded-lg border border-red-100 p-3">
                        <p className="text-[11px] font-semibold text-red-700 mb-1 uppercase tracking-wide">
                            Quick Fix
                        </p>
                        <p className="text-xs text-slate-600 text-left">
                            Open a terminal in your <code className="bg-slate-100 px-1.5 py-0.5 rounded text-[11px] font-mono">backend/</code> folder and run:
                        </p>
                        <pre className="mt-2 bg-slate-900 text-green-400 text-xs px-3 py-2 rounded-md text-left overflow-x-auto">
                            uvicorn main:app --reload --port 8000
                        </pre>
                    </div>
                )}

                <details className="mt-4 text-left">
                    <summary className="text-xs text-slate-400 cursor-pointer hover:text-slate-600">
                        Technical Details
                    </summary>
                    <pre className="mt-2 bg-white rounded-lg border border-slate-100 p-3 text-xs text-red-600 font-mono overflow-auto max-h-40">
                        {errMsg}
                    </pre>
                </details>

                {onRetry && (
                    <button
                        onClick={onRetry}
                        className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182M2.985 19.644l3.181-3.183" />
                        </svg>
                        Retry
                    </button>
                )}
            </div>
        </div>
    );
}