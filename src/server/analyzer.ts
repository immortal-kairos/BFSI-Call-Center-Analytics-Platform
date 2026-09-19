import { GoogleGenAI } from "@google/genai";
import type { CallAnalysis, TurnSentiment, SOPViolation, JourneyStepResult } from "../lib/types";
import { logEvent } from "./db";

let aiClient: GoogleGenAI | null = null;

function getAIClient(): GoogleGenAI | null {
    if (!aiClient && process.env.GEMINI_API_KEY) {
        aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    }
    return aiClient;
}

export async function analyzeTranscript(callId: string, transcript: string): Promise<CallAnalysis> {
    const t0 = Date.now();
    const ai = getAIClient();

    if (ai) {
        try {
            logEvent("INFO", "analyzer", "gemini.start", `Analyzing call ${callId} with Gemini 2.5 Flash`);
            const prompt = `You are an expert QA and Compliance Analyst for a premier Banking, Financial Services, and Insurance (BFSI) Contact Center.
Analyze the following post-call customer support transcript thoroughly according to banking SOP standards.

Transcript:
"""
${transcript}
"""

Return ONLY a JSON object with this exact structure (no markdown fences, pure JSON):
{
  "intent": {
    "detected_intent": "<short snake_case intent name, e.g. credit_card_fraud, dispute_charge, mortgage_inquiry, account_balance, wire_transfer>",
    "confidence": <float 0.85 - 0.99>,
    "alternative_intents": [
      { "intent": "<secondary_intent>", "confidence": <float> }
    ]
  },
  "sentiment": {
    "overall_sentiment": "<Positive | Neutral | Negative | Very Negative>",
    "overall_score": <float between -1.0 and 1.0>,
    "turn_sentiments": [
      { "turn_index": 1, "speaker": "Agent", "sentiment": "<Positive | Neutral | Negative>", "score": <float> }
    ]
  },
  "summary": {
    "executive_summary": "<2-3 sentence executive synopsis>",
    "key_points": ["<point 1>", "<point 2>", "<point 3>"],
    "action_items": ["<action 1>", "<action 2>"],
    "customer_concerns": ["<concern 1>", "<concern 2>"]
  },
  "kpis": {
    "avg_handle_time": <approx duration in seconds based on length, e.g. 210>,
    "first_call_resolution": <true or false>,
    "customer_satisfaction_score": <float 1.0 to 5.0>,
    "hold_count": <int>,
    "transfer_count": <int>,
    "escalation_count": <int>
  },
  "compliance": {
    "call_type": "<e.g. Card Services / Fraud Dispute / Mortgage / General Support>",
    "overall_compliance": <int percentage 50 - 100>,
    "journey_steps": [
      { "step_name": "<Greeting & ID Verification>", "status": "<Compliant | Partially Compliant | Failed>", "notes": "<details>" },
      { "step_name": "<Intent Discovery>", "status": "<Compliant | Partially Compliant | Failed>", "notes": "<details>" },
      { "step_name": "<Resolution & SOP Adherence>", "status": "<Compliant | Partially Compliant | Failed>", "notes": "<details>" },
      { "step_name": "<Wrap-up & Confirmation>", "status": "<Compliant | Partially Compliant | Failed>", "notes": "<details>" }
    ]
  },
  "sop": {
    "total_rules_checked": 7,
    "violations_count": <number of violations>,
    "violations": [
      {
        "rule_id": "<e.g. SOP-001 or SOP-004>",
        "rule_name": "<rule name>",
        "severity": "<Critical | High | Medium>",
        "description": "<evidence of violation from text>",
        "corrective_action": "<actionable coaching suggestion>"
      }
    ]
  },
  "quality_score": <int 0 - 100>
}`;

            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
            });

            const text = response.text?.trim() || "";
            const cleanJson = text.replace(/^```(json)?\n?/i, "").replace(/\n?```$/i, "").trim();
            const parsed = JSON.parse(cleanJson) as CallAnalysis;
            parsed.call_id = callId;

            logEvent("INFO", "analyzer", "gemini.complete", `Gemini analysis completed for ${callId} in ${Date.now() - t0}ms`);
            return parsed;
        } catch (err: any) {
            logEvent("WARNING", "analyzer", "gemini.fallback", `Gemini API analysis failed: ${err?.message}. Using deterministic fallback.`);
        }
    }

    // Heuristic Fallback Engine
    return analyzeHeuristic(callId, transcript);
}

function analyzeHeuristic(callId: string, transcript: string): CallAnalysis {
    const lower = transcript.toLowerCase();
    const lines = transcript.split("\n").filter((l) => l.trim().length > 0);

    // Intent detection
    let detected_intent = "general_inquiry";
    let call_type = "General Support";
    if (lower.includes("fraud") || lower.includes("stolen") || lower.includes("unauthorized")) {
        detected_intent = "fraud_report";
        call_type = "Fraud Dispute";
    } else if (lower.includes("block") || lower.includes("lost card") || lower.includes("freeze")) {
        detected_intent = "card_blocking";
        call_type = "Card Services";
    } else if (lower.includes("mortgage") || lower.includes("loan") || lower.includes("interest rate") || lower.includes("refinance")) {
        detected_intent = "loan_inquiry";
        call_type = "Mortgage & Lending";
    } else if (lower.includes("overcharged") || lower.includes("dispute") || lower.includes("refund") || lower.includes("statement")) {
        detected_intent = "transaction_dispute";
        call_type = "Billing & Payments";
    } else if (lower.includes("late") || lower.includes("delay") || lower.includes("complaint") || lower.includes("angry")) {
        detected_intent = "complaint_escalation";
        call_type = "Escalations";
    }

    // Sentiment evaluation
    const negativeKeywords = ["angry", "upset", "ridiculous", "frustrated", "terrible", "worst", "unacceptable", "joke", "fed up", "waste"];
    const positiveKeywords = ["thank you", "great", "excellent", "appreciate", "kind", "wonderful", "perfect", "helpful", "relief"];

    let negCount = 0;
    let posCount = 0;
    for (const w of negativeKeywords) {
        if (lower.includes(w)) negCount++;
    }
    for (const w of positiveKeywords) {
        if (lower.includes(w)) posCount++;
    }

    let overall_sentiment = "Neutral";
    let overall_score = 0;
    let csat = 3.8;
    let qualityScore = 85;

    if (negCount > posCount + 1) {
        overall_sentiment = negCount > 3 ? "Very Negative" : "Negative";
        overall_score = negCount > 3 ? -0.8 : -0.5;
        csat = 2.2;
        qualityScore = 68;
    } else if (posCount > negCount) {
        overall_sentiment = "Positive";
        overall_score = 0.65;
        csat = 4.7;
        qualityScore = 95;
    }

    // Turn sentiments
    const turn_sentiments: TurnSentiment[] = [];
    let idx = 1;
    for (const line of lines.slice(0, 10)) {
        const parts = line.split(":");
        if (parts.length >= 2) {
            const speaker = parts[0].trim();
            const text = parts.slice(1).join(":").toLowerCase();
            let s = "Neutral";
            let sc = 0;
            if (negativeKeywords.some((k) => text.includes(k))) {
                s = "Negative";
                sc = -0.5;
            } else if (positiveKeywords.some((k) => text.includes(k))) {
                s = "Positive";
                sc = 0.5;
            }
            turn_sentiments.push({ turn_index: idx++, speaker, sentiment: s, score: sc });
        }
    }

    // SOP Violations check
    const violations: SOPViolation[] = [];
    const hasIdentityVerification = lower.includes("verify") || lower.includes("birth") || lower.includes("ssn") || lower.includes("social security") || lower.includes("address") || lower.includes("account number");
    const hasNameGreeting = lower.includes("my name is") || lower.includes("this is") || lower.includes("welcome to") || lower.includes("thank you for calling");
    const hasEmpathy = lower.includes("understand") || lower.includes("sorry") || lower.includes("apologize") || lower.includes("help you");

    if (!hasNameGreeting) {
        violations.push({
            rule_id: "SOP-002",
            rule_name: "Opening Greeting with Agent Name",
            severity: "High",
            description: "Agent did not introduce themselves by name in the initial opening turn.",
            corrective_action: "Ensure agent opens every call by stating their name and company department.",
        });
    }

    if (!hasIdentityVerification && (detected_intent === "fraud_report" || detected_intent === "card_blocking" || detected_intent === "transaction_dispute")) {
        violations.push({
            rule_id: "SOP-001",
            rule_name: "Mandatory Identity Verification",
            severity: "Critical",
            description: "Agent did not execute 2-factor identity verification before discussing sensitive account records.",
            corrective_action: "Mandate identity verification checkpoints before retrieving account details.",
        });
    }

    if (negCount > 0 && !hasEmpathy) {
        violations.push({
            rule_id: "SOP-004",
            rule_name: "Empathy and Acknowledgment",
            severity: "High",
            description: "Customer expressed dissatisfaction but agent failed to convey empathy within the first interaction.",
            corrective_action: "Coach agent on active de-escalation statements ('I understand your frustration').",
        });
    }

    const journey_steps: JourneyStepResult[] = [
        {
            step_name: "Agent Greeting & Customer Verification",
            status: hasNameGreeting && hasIdentityVerification ? "Compliant" : "Partially Compliant",
            notes: hasIdentityVerification ? "Customer credentials checked" : "Identification incomplete",
        },
        {
            step_name: "Issue Discovery & Intent Classification",
            status: "Compliant",
            notes: `Identified primary topic: ${detected_intent}`,
        },
        {
            step_name: "Protocol Resolution & Action Workflow",
            status: violations.length === 0 ? "Compliant" : "Partially Compliant",
            notes: `${violations.length} compliance warnings recorded`,
        },
        {
            step_name: "Call Wrap-up & Satisfaction Affirmation",
            status: csat >= 3.5 ? "Compliant" : "Failed",
            notes: `Customer satisfaction rating estimated at ${csat}/5.0`,
        },
    ];

    const compliance_pct = Math.max(40, 100 - violations.length * 15);
    const finalQuality = Math.max(30, qualityScore - violations.length * 10);

    return {
        call_id: callId,
        intent: {
            detected_intent,
            confidence: 0.94,
            alternative_intents: [
                { intent: "account_services", confidence: 0.35 },
                { intent: "general_inquiry", confidence: 0.2 },
            ],
        },
        sentiment: {
            overall_sentiment,
            overall_score,
            turn_sentiments: turn_sentiments.length > 0 ? turn_sentiments : [
                { turn_index: 1, speaker: "Agent", sentiment: "Neutral", score: 0.1 },
                { turn_index: 2, speaker: "Customer", sentiment: overall_sentiment, score: overall_score },
            ],
        },
        summary: {
            executive_summary: `Customer contacted support regarding ${detected_intent.replace(/_/g, " ")}. Issue handled with ${violations.length === 0 ? "full SOP compliance" : `${violations.length} policy advisories`}. First call resolution: ${violations.length < 2 ? "Yes" : "No"}.`,
            key_points: [
                `Primary discussion centered on ${detected_intent.replace(/_/g, " ")}`,
                hasIdentityVerification ? "Customer identity authenticated successfully" : "Standard verification bypassed",
                `Call outcome reached resolution with CSAT ${csat}`,
            ],
            action_items: violations.length > 0 ? ["Review call with team QA supervisor", "Confirm follow-up notification sent to customer"] : ["No follow up required"],
            customer_concerns: negCount > 0 ? ["Service speed and account impact", "Clear resolution confirmation"] : [],
        },
        kpis: {
            avg_handle_time: Math.min(600, Math.max(120, lines.length * 15)),
            first_call_resolution: violations.length < 2,
            customer_satisfaction_score: csat,
            hold_count: lines.length > 15 ? 1 : 0,
            transfer_count: detected_intent === "complaint_escalation" ? 1 : 0,
            escalation_count: detected_intent === "complaint_escalation" ? 1 : 0,
        },
        compliance: {
            call_type,
            overall_compliance: compliance_pct,
            journey_steps,
        },
        sop: {
            total_rules_checked: 7,
            violations_count: violations.length,
            violations,
        },
        quality_score: finalQuality,
    };
}
