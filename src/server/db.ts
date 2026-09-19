import fs from "fs";
import path from "path";
import type {
    CallAnalysis,
    DashboardKPIs,
    AgentPerformance,
    SOPViolation,
    JourneyStepResult,
    TurnSentiment,
} from "../lib/types";

export interface LogEntryRecord {
    id: number;
    timestamp: string;
    level: "DEBUG" | "INFO" | "WARNING" | "ERROR" | "CRITICAL";
    source: string;
    event: string;
    request_id: string | null;
    endpoint: string | null;
    method: string | null;
    status_code: number | null;
    duration_ms: number | null;
    message: string;
    extra: Record<string, any> | null;
}

export interface StoredAudioMetadata {
    audio_filename: string | null;
    audio_duration_seconds: number | null;
    is_dual_channel: boolean | null;
    source: string;
    created_at: string | null;
}

// In-memory data structures
const callsMap = new Map<string, CallAnalysis>();
const transcriptsMap = new Map<string, string>();
const audioMetaMap = new Map<string, StoredAudioMetadata>();
const callMetaMap = new Map<string, Record<string, string>>();
const sopRulesMap = new Map<string, Record<string, string>>();
const logsList: LogEntryRecord[] = [];
let logIdCounter = 1;

// Robust CSV parser
function parseCSV(content: string): Record<string, string>[] {
    const lines = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    if (lines.length < 2) return [];

    const headers: string[] = [];
    let firstLine = lines[0];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < firstLine.length; i++) {
        const c = firstLine[i];
        if (c === '"') {
            inQuotes = !inQuotes;
        } else if (c === "," && !inQuotes) {
            headers.push(cur.trim());
            cur = "";
        } else {
            cur += c;
        }
    }
    headers.push(cur.trim());

    const records: Record<string, string>[] = [];
    for (let lineIdx = 1; lineIdx < lines.length; lineIdx++) {
        const line = lines[lineIdx].trim();
        if (!line) continue;

        const row: string[] = [];
        cur = "";
        inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (c === '"') {
                if (inQuotes && line[i + 1] === '"') {
                    cur += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (c === "," && !inQuotes) {
                row.push(cur.trim());
                cur = "";
            } else {
                cur += c;
            }
        }
        row.push(cur.trim());

        const record: Record<string, string> = {};
        for (let h = 0; h < headers.length; h++) {
            record[headers[h]] = row[h] ?? "";
        }
        records.push(record);
    }
    return records;
}

export function logEvent(
    level: "DEBUG" | "INFO" | "WARNING" | "ERROR" | "CRITICAL",
    source: string,
    event: string,
    message: string,
    opt?: {
        request_id?: string | null;
        endpoint?: string | null;
        method?: string | null;
        status_code?: number | null;
        duration_ms?: number | null;
        extra?: Record<string, any> | null;
    }
) {
    const entry: LogEntryRecord = {
        id: logIdCounter++,
        timestamp: new Date().toISOString(),
        level,
        source,
        event,
        request_id: opt?.request_id || null,
        endpoint: opt?.endpoint || null,
        method: opt?.method || null,
        status_code: opt?.status_code ?? null,
        duration_ms: opt?.duration_ms ?? null,
        message,
        extra: opt?.extra || null,
    };
    logsList.push(entry);
    // Keep last 1500 logs in memory
    if (logsList.length > 1500) {
        logsList.shift();
    }
}

export function initDatabase() {
    const cwd = process.cwd();
    const dataDir = path.join(cwd, "Data");
    const metaDir = path.join(dataDir, "Metadata");
    const recDir = path.join(dataDir, "Call Recordings");

    logEvent("INFO", "system", "db.init", "Initializing call center database from dataset");

    // 1. Load SOP Rules
    const sopPath = path.join(metaDir, "sop_rules.csv");
    if (fs.existsSync(sopPath)) {
        try {
            const sopRecords = parseCSV(fs.readFileSync(sopPath, "utf-8"));
            for (const r of sopRecords) {
                if (r.rule_id) {
                    sopRulesMap.set(r.rule_id, r);
                }
            }
        } catch (e: any) {
            logEvent("WARNING", "system", "sop.load_failed", `Could not parse sop_rules.csv: ${e?.message}`);
        }
    }

    // 2. Load Call Metadata
    const metaPath = path.join(metaDir, "call_metadata.csv");
    let metaRecords: Record<string, string>[] = [];
    if (fs.existsSync(metaPath)) {
        try {
            metaRecords = parseCSV(fs.readFileSync(metaPath, "utf-8"));
            for (const r of metaRecords) {
                if (r.call_id) {
                    callMetaMap.set(r.call_id, r);
                    if (r.full_transcript) {
                        transcriptsMap.set(r.call_id, r.full_transcript);
                    }
                }
            }
        } catch (e: any) {
            logEvent("WARNING", "system", "meta.load_failed", `Could not parse call_metadata.csv: ${e?.message}`);
        }
    }

    // 3. Load text transcripts from Call Recordings directory if available
    if (fs.existsSync(recDir)) {
        try {
            const files = fs.readdirSync(recDir);
            for (const f of files) {
                if (f.endsWith(".txt")) {
                    const match = f.match(/(\d+)/);
                    if (match) {
                        const callId = `CALL_${match[1].padStart(3, "0")}`;
                        const tContent = fs.readFileSync(path.join(recDir, f), "utf-8");
                        transcriptsMap.set(callId, tContent);
                    }
                }
            }
        } catch (e: any) {
            logEvent("WARNING", "system", "transcripts.load_failed", `Could not read recordings folder: ${e?.message}`);
        }
    }

    // 4. Load benchmark call_analysis.csv
    const analysisPath = path.join(metaDir, "call_analysis.csv");
    if (fs.existsSync(analysisPath)) {
        try {
            const analysisRecords = parseCSV(fs.readFileSync(analysisPath, "utf-8"));
            for (const r of analysisRecords) {
                const callId = r.call_id;
                if (!callId) continue;

                const meta = callMetaMap.get(callId) || {};
                const transcript = transcriptsMap.get(callId) || meta.full_transcript || "";

                // Parse turn sentiments from transcript lines
                const turnSentiments: TurnSentiment[] = [];
                const lines = transcript.split("\n");
                let turnIdx = 1;
                for (const line of lines) {
                    const m = line.match(/^(Agent|Customer|Speaker\s*[A-Z0-9]):\s*(.*)$/i);
                    if (m) {
                        const speaker = m[1];
                        const text = m[2];
                        let turnSent = "Neutral";
                        let score = 0;
                        if (r.primary_sentiment === "Positive") {
                            turnSent = speaker.toLowerCase().includes("customer") ? "Positive" : "Positive";
                            score = 0.6;
                        } else if (r.primary_sentiment.toLowerCase().includes("negative")) {
                            turnSent = speaker.toLowerCase().includes("customer") ? "Negative" : "Neutral";
                            score = -0.6;
                        }
                        turnSentiments.push({
                            turn_index: turnIdx++,
                            speaker,
                            sentiment: turnSent,
                            score,
                        });
                    }
                }

                // Parse SOP violations
                const violations: SOPViolation[] = [];
                const violationText = r.sop_violation_details || "";
                if (violationText && violationText !== "None" && violationText !== "none") {
                    const parts = violationText.split(";");
                    for (const p of parts) {
                        const trimmed = p.trim();
                        if (!trimmed) continue;
                        const matchRule = trimmed.match(/^(SOP-\d+):\s*(.*)$/);
                        const ruleId = matchRule ? matchRule[1] : "SOP-001";
                        const desc = matchRule ? matchRule[2] : trimmed;
                        const ruleMeta = sopRulesMap.get(ruleId) || {};
                        violations.push({
                            rule_id: ruleId,
                            rule_name: ruleMeta.rule_name || ruleId,
                            severity: ruleMeta.severity || "High",
                            description: desc,
                            corrective_action: ruleMeta.corrective_action || "Coaching and process refresher",
                        });
                    }
                }

                // Journey steps
                const journeySteps: JourneyStepResult[] = [
                    {
                        step_name: "Customer Greeting & Identity Verification",
                        status: r.sop_violations === "0" ? "Compliant" : "Partially Compliant",
                        notes: "Verified identity standards per SOP requirements",
                    },
                    {
                        step_name: "Issue Discovery & Intent Recognition",
                        status: "Compliant",
                        notes: `Primary intent detected: ${r.intent_detected || meta.primary_intent || "General"}`,
                    },
                    {
                        step_name: "Resolution Workflow & Policy Adherence",
                        status: Number(r.golden_journey_compliance_pct) > 70 ? "Compliant" : "Partially Compliant",
                        notes: `FCR: ${r.first_call_resolution}. Score: ${r.call_quality_score}/100`,
                    },
                    {
                        step_name: "Call Wrap-up & Satisfaction Check",
                        status: Number(r.customer_satisfaction) >= 3.5 ? "Compliant" : "Failed",
                        notes: `Predicted CSAT: ${r.customer_satisfaction}/5`,
                    },
                ];

                const durationSec = Number(meta.duration_seconds) || 240;
                const csat = Number(r.customer_satisfaction) || 3.5;
                const qualityScore = Number(r.call_quality_score) || 75;
                const complianceScore = Number(r.golden_journey_compliance_pct) || 80;

                const analysis: CallAnalysis = {
                    call_id: callId,
                    intent: {
                        detected_intent: r.intent_detected || meta.primary_intent || "general_inquiry",
                        confidence: 0.92,
                        alternative_intents: [
                            { intent: "service_inquiry", confidence: 0.28 },
                            { intent: "account_services", confidence: 0.14 },
                        ],
                    },
                    sentiment: {
                        overall_sentiment: r.primary_sentiment || "Neutral",
                        overall_score: Number(r.sentiment_score) || 0,
                        turn_sentiments: turnSentiments.length > 0 ? turnSentiments.slice(0, 8) : [
                            { turn_index: 1, speaker: "Agent", sentiment: "Neutral", score: 0.1 },
                            { turn_index: 2, speaker: "Customer", sentiment: r.primary_sentiment || "Neutral", score: Number(r.sentiment_score) || 0 },
                        ],
                    },
                    summary: {
                        executive_summary: `Call regarding ${meta.call_type || r.intent_detected || "customer request"}. Customer discussed ${r.key_phrases?.split("|").slice(0, 3).join(", ") || "account issues"}. Call completed with FCR=${r.first_call_resolution || "Yes"}.`,
                        key_points: r.key_phrases ? r.key_phrases.split("|").slice(0, 5) : ["Customer request handled", "Verified account details"],
                        action_items: r.follow_up_required === "Yes" ? ["Submit follow-up ticket", "Confirm customer account credit"] : ["No follow up required"],
                        customer_concerns: r.primary_sentiment.toLowerCase().includes("negative") ? ["Wait times and service delay", "Fee transparency"] : [],
                    },
                    kpis: {
                        avg_handle_time: durationSec,
                        first_call_resolution: r.first_call_resolution === "Yes",
                        customer_satisfaction_score: csat,
                        hold_count: durationSec > 300 ? 2 : (durationSec > 180 ? 1 : 0),
                        transfer_count: r.escalation_flag === "Yes" ? 1 : 0,
                        escalation_count: r.escalation_flag === "Yes" ? 1 : 0,
                    },
                    compliance: {
                        call_type: meta.call_type || "Customer Support",
                        overall_compliance: complianceScore,
                        journey_steps: journeySteps,
                    },
                    sop: {
                        total_rules_checked: 7,
                        violations_count: violations.length,
                        violations,
                    },
                    quality_score: qualityScore,
                };

                callsMap.set(callId, analysis);
                audioMetaMap.set(callId, {
                    audio_filename: meta.recording_file || `${callId}.mp3`,
                    audio_duration_seconds: durationSec,
                    is_dual_channel: false,
                    source: "benchmark",
                    created_at: meta.call_date ? `${meta.call_date}T${meta.call_time || "10:00:00"}Z` : new Date().toISOString(),
                });
            }
        } catch (e: any) {
            logEvent("ERROR", "system", "analysis.load_failed", `Could not parse call_analysis.csv: ${e?.message}`);
        }
    }

    logEvent(
        "INFO",
        "system",
        "db.ready",
        `Successfully loaded ${callsMap.size} calls, ${transcriptsMap.size} transcripts, ${sopRulesMap.size} SOP rules.`
    );
}

// Queries
export function getAllCalls(): CallAnalysis[] {
    return Array.from(callsMap.values());
}

export function getCall(callId: string): (CallAnalysis & { transcript?: string; audio_metadata?: StoredAudioMetadata }) | null {
    const analysis = callsMap.get(callId);
    if (!analysis) return null;
    return {
        ...analysis,
        transcript: transcriptsMap.get(callId) || "",
        audio_metadata: audioMetaMap.get(callId),
    };
}

export function getTranscript(callId: string): string | null {
    return transcriptsMap.get(callId) || null;
}

export function saveCall(
    callId: string,
    analysis: CallAnalysis,
    transcript: string,
    meta?: Partial<StoredAudioMetadata>
) {
    callsMap.set(callId, analysis);
    transcriptsMap.set(callId, transcript);
    audioMetaMap.set(callId, {
        audio_filename: meta?.audio_filename || `${callId}.mp3`,
        audio_duration_seconds: meta?.audio_duration_seconds || analysis.kpis.avg_handle_time,
        is_dual_channel: meta?.is_dual_channel ?? false,
        source: meta?.source || "upload",
        created_at: meta?.created_at || new Date().toISOString(),
    });
}

export function deleteCall(callId: string): boolean {
    const had = callsMap.has(callId);
    callsMap.delete(callId);
    transcriptsMap.delete(callId);
    audioMetaMap.delete(callId);
    callMetaMap.delete(callId);
    return had;
}

export function deleteAllCalls(sourceFilter?: string): { deleted_count: number } {
    let count = 0;
    if (sourceFilter) {
        for (const [id, meta] of audioMetaMap.entries()) {
            if (meta.source === sourceFilter) {
                deleteCall(id);
                count++;
            }
        }
    } else {
        count = callsMap.size;
        callsMap.clear();
        transcriptsMap.clear();
        audioMetaMap.clear();
        callMetaMap.clear();
    }
    return { deleted_count: count };
}

export function getDashboardKPIs(): DashboardKPIs {
    const calls = Array.from(callsMap.values());
    const total = calls.length;
    if (total === 0) {
        return {
            total_calls: 0,
            avg_csat: 0,
            avg_compliance: 0,
            total_sop_violations: 0,
            avg_quality_score: 0,
            avg_handle_time: 0,
            intent_distribution: [],
            sentiment_distribution: [],
            call_type_distribution: [],
        };
    }

    const avg_csat = Number((calls.reduce((s, c) => s + c.kpis.customer_satisfaction_score, 0) / total).toFixed(1));
    const avg_compliance = Number((calls.reduce((s, c) => s + c.compliance.overall_compliance, 0) / total).toFixed(1));
    const avg_quality_score = Number((calls.reduce((s, c) => s + c.quality_score, 0) / total).toFixed(1));
    const total_sop_violations = calls.reduce((s, c) => s + c.sop.violations_count, 0);
    const avg_handle_time = Math.round(calls.reduce((s, c) => s + c.kpis.avg_handle_time, 0) / total);

    const intentCount: Record<string, number> = {};
    const sentCount: Record<string, number> = {};
    const typeCount: Record<string, number> = {};

    for (const c of calls) {
        const intent = c.intent.detected_intent || "unknown";
        intentCount[intent] = (intentCount[intent] || 0) + 1;

        const sent = c.sentiment.overall_sentiment || "Neutral";
        sentCount[sent] = (sentCount[sent] || 0) + 1;

        const ct = c.compliance.call_type || "General";
        typeCount[ct] = (typeCount[ct] || 0) + 1;
    }

    return {
        total_calls: total,
        avg_csat,
        avg_compliance,
        total_sop_violations,
        avg_quality_score,
        avg_handle_time,
        intent_distribution: Object.entries(intentCount).map(([intent, count]) => ({ intent, count })),
        sentiment_distribution: Object.entries(sentCount).map(([sentiment, count]) => ({ sentiment, count })),
        call_type_distribution: Object.entries(typeCount).map(([call_type, count]) => ({ call_type, count })),
    };
}

export function getAgentPerformance(): Record<string, AgentPerformance> {
    const agentMap: Record<string, { calls: CallAnalysis[]; agentName: string }> = {};

    for (const [callId, analysis] of callsMap.entries()) {
        const meta = callMetaMap.get(callId);
        const agentId = meta?.agent_id || "AGT-1001";
        const agentName = meta?.agent_name || "Sandra";

        if (!agentMap[agentId]) {
            agentMap[agentId] = { calls: [], agentName };
        }
        agentMap[agentId].calls.push(analysis);
    }

    const performance: Record<string, AgentPerformance> = {};
    for (const [agentId, { calls }] of Object.entries(agentMap)) {
        const n = calls.length;
        if (n === 0) continue;

        const avgCsat = calls.reduce((s, c) => s + c.kpis.customer_satisfaction_score, 0) / n;
        const avgComp = calls.reduce((s, c) => s + c.compliance.overall_compliance, 0) / n;
        const avgQual = calls.reduce((s, c) => s + c.quality_score, 0) / n;
        const avgHandle = calls.reduce((s, c) => s + c.kpis.avg_handle_time, 0) / n;

        performance[agentId] = {
            agent_id: agentId,
            total_calls: n,
            avg_csat: Number(avgCsat.toFixed(1)),
            avg_compliance: Number(avgComp.toFixed(1)),
            avg_quality_score: Number(avgQual.toFixed(1)),
            avg_handle_time: Math.round(avgHandle),
            calls: calls.map((c) => c.call_id),
        };
    }
    return performance;
}

export function getComplianceViolations(): any[] {
    const violations: any[] = [];
    for (const [callId, analysis] of callsMap.entries()) {
        for (const v of analysis.sop.violations) {
            violations.push({
                call_id: callId,
                rule_id: v.rule_id,
                rule_name: v.rule_name,
                severity: v.severity,
                violated: true,
                description: v.description,
                corrective_action: v.corrective_action,
            });
        }
    }
    return violations;
}

export function getIntents(): any[] {
    const results: any[] = [];
    for (const [callId, analysis] of callsMap.entries()) {
        results.push({
            call_id: callId,
            intent: analysis.intent.detected_intent,
            intent_id: analysis.intent.detected_intent,
            confidence: analysis.intent.confidence,
            csat: analysis.kpis.customer_satisfaction_score,
            sentiment: analysis.sentiment.overall_sentiment,
        });
    }
    return results;
}

export function getLogs(params?: {
    limit?: number;
    level?: string;
    source?: string;
    request_id?: string;
    since?: string;
}): { total: number; logs: LogEntryRecord[] } {
    let filtered = [...logsList];

    if (params?.level) {
        filtered = filtered.filter((l) => l.level === params.level);
    }
    if (params?.source) {
        filtered = filtered.filter((l) => l.source === params.source);
    }
    if (params?.request_id) {
        filtered = filtered.filter((l) => l.request_id === params.request_id);
    }
    if (params?.since) {
        const sinceDate = new Date(params.since).getTime();
        filtered = filtered.filter((l) => new Date(l.timestamp).getTime() >= sinceDate);
    }

    filtered.reverse(); // newest first
    const limit = params?.limit || 200;
    const paged = filtered.slice(0, limit);

    return {
        total: filtered.length,
        logs: paged,
    };
}

export function getLogsSummary(): { counts_by_level: Record<string, number>; latest_timestamp: string | null } {
    const counts: Record<string, number> = {
        DEBUG: 0,
        INFO: 0,
        WARNING: 0,
        ERROR: 0,
        CRITICAL: 0,
    };
    let latest: string | null = null;

    for (const l of logsList) {
        counts[l.level] = (counts[l.level] || 0) + 1;
        if (!latest || l.timestamp > latest) {
            latest = l.timestamp;
        }
    }

    return {
        counts_by_level: counts,
        latest_timestamp: latest,
    };
}

export function getConnectivityLogs(params?: {
    limit?: number;
    request_id?: string;
    since?: string;
}): { total: number; pairs: any[] } {
    const limit = params?.limit || 100;
    const reqLogs = logsList.filter((l) => l.source === "api" && l.event.startsWith("request."));

    const byRid = new Map<string, LogEntryRecord[]>();
    for (const l of reqLogs) {
        const rid = l.request_id || "unknown";
        if (!byRid.has(rid)) byRid.set(rid, []);
        byRid.get(rid)!.push(l);
    }

    const pairs: any[] = [];
    for (const [rid, events] of byRid.entries()) {
        const startEv = events.find((e) => e.event === "request.start");
        const endEv = events.find((e) => e.event === "request.end" || e.event === "request.error");
        const startExtra = startEv?.extra || {};

        pairs.push({
            request_id: rid,
            method: startEv?.method || null,
            endpoint: startEv?.endpoint || null,
            client_ip: startExtra.client_ip || "127.0.0.1",
            user_agent: startExtra.user_agent || null,
            started_at: startEv?.timestamp || null,
            ended_at: endEv?.timestamp || null,
            status_code: endEv?.status_code || null,
            duration_ms: endEv?.duration_ms || null,
            level: endEv?.level || startEv?.level || "INFO",
            error_message: endEv?.event === "request.error" ? endEv.message : null,
        });
    }

    pairs.sort((a, b) => (b.started_at || "").localeCompare(a.started_at || ""));
    const sliced = pairs.slice(0, limit);

    return {
        total: pairs.length,
        pairs: sliced,
    };
}
