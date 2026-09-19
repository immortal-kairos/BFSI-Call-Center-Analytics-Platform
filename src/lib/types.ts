export interface TurnSentiment {
    turn_index: number;
    speaker: string;
    sentiment: string;
    score: number;
}

export interface IntentResult {
    detected_intent: string;
    confidence: number;
    alternative_intents?: { intent: string; confidence: number }[];
}

export interface SentimentResult {
    overall_sentiment: string;
    overall_score: number;
    turn_sentiments: TurnSentiment[];
}

export interface SummaryResult {
    executive_summary: string;
    key_points: string[];
    action_items: string[];
    customer_concerns: string[];
}

export interface KPIResult {
    avg_handle_time: number;
    first_call_resolution: boolean;
    customer_satisfaction_score: number;
    hold_count: number;
    transfer_count: number;
    escalation_count: number;
}

export interface JourneyStepResult {
    step_name: string;
    status: string;
    notes: string;
}

export interface ComplianceResult {
    call_type: string;
    overall_compliance: number;
    journey_steps: JourneyStepResult[];
}

export interface SOPViolation {
    rule_id: string;
    rule_name: string;
    severity: string;
    description: string;
    corrective_action: string;
}

export interface SOPResult {
    total_rules_checked: number;
    violations_count: number;
    violations: SOPViolation[];
}

export interface CallAnalysis {
    call_id: string;
    intent: IntentResult;
    sentiment: SentimentResult;
    summary: SummaryResult;
    kpis: KPIResult;
    compliance: ComplianceResult;
    sop: SOPResult;
    quality_score: number;
}

export interface DashboardKPIs {
    total_calls: number;
    avg_csat: number;
    avg_compliance: number;
    total_sop_violations: number;
    avg_quality_score: number;
    avg_handle_time: number;
    intent_distribution: { intent: string; count: number }[];
    sentiment_distribution: { sentiment: string; count: number }[];
    call_type_distribution: { call_type: string; count: number }[];
}

export interface AgentPerformance {
    agent_id: string;
    total_calls: number;
    avg_csat: number;
    avg_compliance: number;
    avg_quality_score: number;
    avg_handle_time: number;
    calls: string[];
}