import type {
    CallAnalysis,
    DashboardKPIs,
    AgentPerformance,
} from "./types";

const API_BASE = "/api";

/* ── Error types ─────────────────────────────────────────── */

export type ApiErrorType =
    | "connection_refused"
    | "server_error"
    | "client_error"
    | "timeout"
    | "network_error"
    | "unknown";

export class ApiError extends Error {
    type: ApiErrorType;
    status: number;
    detail: string;

    constructor(type: ApiErrorType, status: number, detail: string) {
        super(detail);
        this.name = "ApiError";
        this.type = type;
        this.status = status;
        this.detail = detail;
    }
}

/* ── fetch wrapper ───────────────────────────────────────── */

async function fetchJSON<T>(
    url: string,
    options?: RequestInit
): Promise<T> {
    let res: Response;
    try {
        res = await fetch(url, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...options?.headers,
            },
        });
    } catch (err: any) {
        const msg = err?.message ?? String(err);
        if (
            msg.includes("ECONNREFUSED") ||
            msg.includes("fetch failed") ||
            msg.includes("NetworkError") ||
            msg.includes("Failed to fetch") ||
            msg.includes("net::ERR_CONNECTION_REFUSED")
        ) {
            throw new ApiError(
                "connection_refused",
                0,
                "Backend is not reachable. Make sure the FastAPI server is running on port 8000."
            );
        }
        if (msg.includes("AbortError") || msg.includes("timeout")) {
            throw new ApiError("timeout", 0, "Request to backend timed out.");
        }
        throw new ApiError("network_error", 0, `Network error: ${msg}`);
    }

    if (!res.ok) {
        const errText = await res.text().catch(() => "");

        if (
            res.status === 500 &&
            (errText.includes("ECONNREFUSED") ||
                errText.includes("connect ECONNREFUSED") ||
                errText.includes("<!DOCTYPE html>"))
        ) {
            throw new ApiError(
                "connection_refused",
                0,
                "Backend is not reachable (connection refused on port 8000). The FastAPI server is not running."
            );
        }

        if (res.status >= 500) {
            throw new ApiError(
                "server_error",
                res.status,
                `Backend returned ${res.status}. Check the FastAPI terminal for stack traces.\n\nResponse: ${errText}`
            );
        }
        if (res.status === 404) {
            throw new ApiError(
                "client_error",
                res.status,
                `Endpoint not found (${res.status}). The API route may not exist on the backend.`
            );
        }
        throw new ApiError("client_error", res.status, `API Error ${res.status}: ${errText}`);
    }
    return res.json();
}

/* ── API functions ───────────────────────────────────────── */

export async function getDashboardKPIs(): Promise<DashboardKPIs> {
    return fetchJSON<DashboardKPIs>(`${API_BASE}/dashboard/kpis`);
}

export async function getCalls(): Promise<CallAnalysis[]> {
    const data = await fetchJSON<{ total: number; calls: CallAnalysis[] }>('/api/calls');
    if (Array.isArray(data?.calls)) {
        return data.calls;
    }
    console.warn("getCalls: backend did not return an array in .calls, got:", typeof data, data);
    return [];
}

export interface AudioMetadata {
    audio_filename: string | null;
    audio_duration_seconds: number | null;
    is_dual_channel: boolean | null;
    source: string;
    created_at: string | null;
}

export async function getCallById(
    callId: string
): Promise<CallAnalysis & { transcript?: string; audio_metadata?: AudioMetadata }> {
    return fetchJSON<CallAnalysis & { transcript?: string; audio_metadata?: AudioMetadata }>(
        `${API_BASE}/calls/${callId}`
    );
}

export async function getTranscript(
    callId: string
): Promise<{ call_id: string; transcript: string }> {
    return fetchJSON<{ call_id: string; transcript: string }>(`${API_BASE}/transcript/${callId}`);
}

export async function getAgentPerformance(): Promise<Record<string, AgentPerformance>> {
    const data = await fetchJSON<Record<string, AgentPerformance>>(`${API_BASE}/agents/performance`);
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
    console.warn("getAgentPerformance: backend did not return an object, got:", typeof data, data);
    return {};
}

export async function getComplianceViolations(): Promise<any[]> {
    const data = await fetchJSON<any[]>(`${API_BASE}/compliance/violations`);
    if (Array.isArray(data)) return data;
    return [];
}

export async function getIntents(): Promise<any[]> {
    const data = await fetchJSON<any[]>(`${API_BASE}/intents`);
    if (Array.isArray(data)) return data;
    return [];
}

export async function analyzeCall(
    callId: string
): Promise<CallAnalysis> {
    return fetchJSON<CallAnalysis>(`${API_BASE}/analyze`, {
        method: "POST",
        body: JSON.stringify({ call_id: callId }),
    });
}

export async function batchAnalyze(
    callIds: string[]
): Promise<CallAnalysis[]> {
    return fetchJSON<CallAnalysis[]>(`${API_BASE}/analyze/batch`, {
        method: "POST",
        body: JSON.stringify({ call_ids: callIds }),
    });
}

export async function healthCheck(): Promise<{
    status: string;
    analyzed_calls: number;
    transcripts: number;
    version: string;
}> {
    return fetchJSON<{ status: string; analyzed_calls: number; transcripts: number; version: string }>(
        `${API_BASE}/health`
    );
}

/* ── Backend status helper (for sidebar) ─────────────────── */

export type BackendStatus =
    | "connected"
    | "disconnected"
    | "error"
    | "checking";

export async function checkBackendStatus(): Promise<BackendStatus> {
    try {
        await healthCheck();
        return "connected";
    } catch (err: any) {
        if (err instanceof ApiError && err.type === "connection_refused") {
            return "disconnected";
        }
        if (err instanceof ApiError && err.type === "server_error") {
            return "error";
        }
        return "disconnected";
    }
}

/* ── MP3 Upload ──────────────────────────────────────────── */

export interface UploadResponse {
    call_id: string;
    transcript: string;
    analysis: CallAnalysis;
    audio_duration_seconds: number;
    is_dual_channel: boolean;
    chunks_processed: number;
    transcription_elapsed_seconds: number;
    total_elapsed_ms: number;
    stages: {
        save_file_ms?: number;
        transcribe_ms?: number;
        analyze_ms?: number;
        persist_ms?: number;
        [k: string]: number | undefined;
    };
    request_id: string;
}

/**
 * Upload an MP3 file to the backend for transcription + analysis.
 * Returns the full analysis result + transcript.
 *
 * `onProgress` is called with the upload progress (0-100) — note that
 * the backend's transcription/analysis phase happens after upload completes,
 * so progress will reach 100% before the response comes back.
 */
export async function uploadMp3(
    file: File,
    options?: {
        agentSpeaker?: number;
        customCallId?: string;
        onProgress?: (
            pct: number,
            phase: "uploading" | "processing" | "done" | "error"
        ) => void;
        signal?: AbortSignal;
    }
): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append("file", file);
    if (options?.agentSpeaker !== undefined) {
        formData.append("agent_speaker", String(options.agentSpeaker));
    }
    if (options?.customCallId) {
        formData.append("custom_call_id", options.customCallId);
    }

    return new Promise<UploadResponse>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${API_BASE}/upload`);

        if (options?.signal) {
            options.signal.addEventListener("abort", () => {
                xhr.abort();
                reject(new ApiError("client_error", 0, "Upload aborted by user."));
            });
        }

        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable && options?.onProgress) {
                const pct = Math.round((e.loaded / e.total) * 100);
                options.onProgress(pct, "uploading");
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const data = JSON.parse(xhr.responseText) as UploadResponse;
                    options?.onProgress?.(100, "done");
                    resolve(data);
                } catch (e: any) {
                    options?.onProgress?.(0, "error");
                    reject(new ApiError("server_error", xhr.status, `Failed to parse response: ${e.message}`));
                }
            } else {
                options?.onProgress?.(0, "error");
                let detail = xhr.responseText;
                try {
                    const j = JSON.parse(xhr.responseText);
                    detail = j.detail || xhr.responseText;
                } catch { }
                if (xhr.status === 0) {
                    reject(new ApiError("connection_refused", 0, "Backend is not reachable."));
                } else if (xhr.status >= 500) {
                    reject(new ApiError("server_error", xhr.status, detail));
                } else {
                    reject(new ApiError("client_error", xhr.status, detail));
                }
            }
        };

        xhr.onerror = () => {
            options?.onProgress?.(0, "error");
            reject(new ApiError("connection_refused", 0, "Network error during upload."));
        };

        xhr.ontimeout = () => {
            options?.onProgress?.(0, "error");
            reject(new ApiError("timeout", 0, "Upload timed out."));
        };

        // After upload finishes, switch to "processing" phase
        xhr.upload.onload = () => {
            options?.onProgress?.(100, "processing");
        };

        xhr.send(formData);
    });
}

/* ── Logs ────────────────────────────────────────────────── */

export type LogLevel = "DEBUG" | "INFO" | "WARNING" | "ERROR" | "CRITICAL";
export type LogSource =
    | "api"
    | "pipeline"
    | "transcriber"
    | "llm"
    | "db"
    | "system"
    | "frontend";

export interface LogEntry {
    id: number;
    timestamp: string;
    level: LogLevel;
    source: LogSource | string;
    event: string;
    request_id: string | null;
    endpoint: string | null;
    method: string | null;
    status_code: number | null;
    duration_ms: number | null;
    message: string;
    extra: Record<string, any> | null;
}

export interface LogsResponse {
    total: number;
    logs: LogEntry[];
}

export interface LogsSummary {
    counts_by_level: Record<string, number>;
    latest_timestamp: string | null;
}

export async function getLogs(params?: {
    limit?: number;
    level?: LogLevel;
    source?: string;
    request_id?: string;
    since?: string;
}): Promise<LogsResponse> {
    const search = new URLSearchParams();
    if (params?.limit) search.set("limit", String(params.limit));
    if (params?.level) search.set("level", params.level);
    if (params?.source) search.set("source", params.source);
    if (params?.request_id) search.set("request_id", params.request_id);
    if (params?.since) search.set("since", params.since);
    const q = search.toString();
    return fetchJSON<LogsResponse>(`${API_BASE}/logs${q ? "?" + q : ""}`);
}

export async function getLogsSummary(): Promise<LogsSummary> {
    return fetchJSON<LogsSummary>(`${API_BASE}/logs/summary`);
}

/* ── Connectivity logs (frontend-backend HTTP pairs) ────── */

export interface ConnectivityPair {
    request_id: string;
    method: string | null;
    endpoint: string | null;
    client_ip: string | null;
    user_agent: string | null;
    started_at: string | null;
    ended_at: string | null;
    status_code: number | null;
    duration_ms: number | null;
    level: string | null;
    error_message: string | null;
}

export interface ConnectivityResponse {
    total: number;
    pairs: ConnectivityPair[];
}

export async function getConnectivityLogs(params?: {
    limit?: number;
    request_id?: string;
    since?: string;
}): Promise<ConnectivityResponse> {
    const search = new URLSearchParams();
    if (params?.limit) search.set("limit", String(params.limit));
    if (params?.request_id) search.set("request_id", params.request_id);
    if (params?.since) search.set("since", params.since);
    const q = search.toString();
    return fetchJSON<ConnectivityResponse>(`${API_BASE}/logs/connectivity${q ? "?" + q : ""}`);
}

/**
 * Send a client-side connectivity log to the backend.
 * Useful for capturing "frontend called /api/X" events that you want to
 * see alongside the backend-side logs on the Logs page.
 */
export async function logClientEvent(event: {
    level?: "INFO" | "WARNING" | "ERROR";
    event: string;
    message: string;
    extra?: Record<string, any>;
}): Promise<void> {
    try {
        await fetch(`${API_BASE}/logs/client`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                level: event.level ?? "INFO",
                event: event.event,
                message: event.message,
                extra: event.extra ?? {},
            }),
        });
    } catch {
        // best-effort; don't break the UI if log ingestion fails
    }
}