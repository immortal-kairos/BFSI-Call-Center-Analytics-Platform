"use client";

import { useState, useRef } from "react";
import { Link } from "@/lib/router";

interface StageTimings {
    transcription_ms?: number;
    diarization_ms?: number;
    analysis_ms?: number;
    persistence_ms?: number;
    total_ms?: number;
}

interface AudioMeta {
    audio_filename?: string;
    audio_duration_seconds?: number;
    is_dual_channel?: boolean;
}

interface UploadResult {
    call_id: string;
    transcript?: string;
    stages?: StageTimings;
    audio_metadata?: AudioMeta;
}

const SAMPLE_TRANSCRIPTS = [
    {
        title: "Credit Card Fraud Alert (Disputed Transaction)",
        text: `Agent: Thank you for calling Horizon Bank fraud protection team. My name is David. Am I speaking with Mrs. Eleanor Vance?
Customer: Yes, hello David. I just got a text message stating that my credit card was used at an electronics store in Miami for twelve hundred dollars, but I am in Chicago right now!
Agent: I completely understand how alarming that is Mrs. Vance, and I am here to help secure your account immediately. For security verification, could you please confirm your date of birth and the last four digits of your Social Security Number?
Customer: Yes, it's July 14, 1982, and last four digits are 9104.
Agent: Thank you for verifying Mrs. Vance. I have immediately frozen the card ending in 4118 to prevent any further charges. I have opened dispute case #FD-88219 for the unauthorized $1,200 transaction.
Customer: Oh thank goodness. Will I have to pay that amount on my statement?
Agent: No, absolutely not. Under our zero liability guarantee, provisional credit will be credited to your account within 24 to 48 hours. A replacement contactless card will be dispatched via expedited FedEx delivery to your address in Chicago.
Customer: That is such a relief. You've been very kind and fast, thank you!
Agent: You are most welcome! Is there anything else I can assist you with today regarding your Horizon Bank accounts?
Customer: No, that solves everything. Thank you David.
Agent: Have a wonderful day, and stay safe Mrs. Vance!`,
    },
    {
        title: "Mortgage Refinance & Rate Inquiry",
        text: `Agent: Welcome to Apex Financial Mortgage Advisory. My name is Sarah. Who do I have the pleasure of speaking with today?
Customer: Hi Sarah, this is Michael Chang. I currently hold a 30-year fixed mortgage with your institution at 6.8%, and I want to explore whether refinancing into a 15-year or lower rate is beneficial.
Agent: Good morning Mr. Chang! I would be delighted to calculate current loan-to-value scenarios for your property. To pull up your mortgage portfolio securely, could you confirm your loan account number or property address?
Customer: Sure, the property is 742 Evergreen Terrace, Springfield.
Agent: Thank you Mr. Chang. Your current principal balance is $342,000 with an estimated equity of 38%. Today our premier refinance fixed rate for qualified borrowers is 5.25%. 
Customer: How much would that save me in monthly interest?
Agent: On a 15-year term, your monthly payment would increase by about $210, but you would save approximately $118,000 in total interest over the life of the loan and pay it off 11 years earlier.
Customer: That sounds very attractive. Can we lock in this rate quote?
Agent: Yes, I can lock this quote for 45 days at zero upfront fee. I've sent the disclosure packet and pre-approval documentation link directly to your verified email.
Customer: Perfect, I will upload the recent paystubs this evening.
Agent: Excellent Mr. Chang. It has been a pleasure assisting you. Thank you for choosing Apex Financial!`,
    },
];

export default function UploadPage() {
    const [file, setFile] = useState<File | null>(null);
    const [manualText, setManualText] = useState<string>("");
    const [customCallId, setCustomCallId] = useState<string>("");
    const [mode, setMode] = useState<"file" | "text">("file");
    const [progress, setProgress] = useState(0);
    const [phase, setPhase] = useState<string>("");
    const [uploading, setUploading] = useState(false);
    const [result, setResult] = useState<UploadResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (f) {
            setFile(f);
            setError(null);
            setResult(null);
            setProgress(0);
            setPhase("");
        }
    };

    const handleUpload = () => {
        if (mode === "file" && !file) {
            setError("Please select an audio file (MP3/WAV) or text transcript first.");
            return;
        }
        if (mode === "text" && !manualText.trim()) {
            setError("Please enter or paste a transcript to analyze.");
            return;
        }

        setUploading(true);
        setError(null);
        setResult(null);
        setProgress(0);
        setPhase(mode === "file" ? "uploading" : "analyzing");

        const formData = new FormData();
        if (mode === "file" && file) {
            formData.append("file", file);
        } else {
            const textBlob = new Blob([manualText], { type: "text/plain" });
            formData.append("file", textBlob, `${customCallId || "CALL_NEW"}.txt`);
        }
        if (customCallId) {
            formData.append("custom_call_id", customCallId);
        }

        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/upload");

        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) {
                const pct = Math.round((e.loaded / e.total) * 50); // upload = 0-50%
                setProgress(pct);
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const data = JSON.parse(xhr.responseText) as UploadResult;
                    setProgress(100);
                    setPhase("done");
                    setResult(data);
                } catch {
                    setError("Invalid JSON response from backend.");
                }
            } else {
                setError(`Upload failed: ${xhr.status} ${xhr.statusText}`);
            }
            setUploading(false);
        };

        xhr.onerror = () => {
            setError("Upload failed. Could not connect to backend.");
            setUploading(false);
        };

        xhr.send(formData);
    };

    const formatTime = (ms?: number) => (ms != null ? `${ms} ms` : "—");

    return (
        <div className="p-6 max-w-4xl mx-auto">
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Upload Call Recording & Transcripts</h1>
            <p className="text-sm text-slate-500 mb-6">
                Upload an audio file (MP3, WAV) or transcript text. The system automatically transcribes, performs speaker diarization, evaluates SOP compliance and sentiment, and persists to the post-call analytics store.
            </p>

            {/* Mode selection tabs */}
            <div className="flex items-center gap-2 mb-4">
                <button
                    type="button"
                    onClick={() => setMode("file")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        mode === "file"
                            ? "bg-blue-600 text-white shadow-sm"
                            : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                    }`}
                >
                    Upload Audio / Transcript File
                </button>
                <button
                    type="button"
                    onClick={() => setMode("text")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        mode === "text"
                            ? "bg-blue-600 text-white shadow-sm"
                            : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                    }`}
                >
                    Paste Transcript / Select Sample
                </button>
            </div>

            {/* Custom Call ID Optional Input */}
            <div className="mb-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                    Custom Call ID (Optional)
                </label>
                <input
                    type="text"
                    placeholder="e.g. CALL_021 (auto-generated if empty)"
                    value={customCallId}
                    onChange={(e) => setCustomCallId(e.target.value)}
                    className="w-full sm:w-80 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
            </div>

            {mode === "file" ? (
                <div
                    className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center cursor-pointer hover:border-blue-400 bg-white transition"
                    onClick={() => inputRef.current?.click()}
                >
                    <input
                        ref={inputRef}
                        type="file"
                        accept="audio/*,.mp3,.wav,.m4a,.ogg,.txt,.json,text/plain"
                        onChange={handleFileChange}
                        className="hidden"
                    />
                    <div className="text-4xl mb-2">🎵</div>
                    <div className="text-sm text-slate-600">
                        {file ? (
                            <span className="font-medium text-slate-900">
                                {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                            </span>
                        ) : (
                            "Click or drop an MP3, WAV, or TXT transcript file here"
                        )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">Supports MP3, WAV, M4A, and TXT transcripts</p>
                </div>
            ) : (
                <div className="space-y-3 bg-white p-4 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-600">
                            Transcript Text
                        </label>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-400">Load sample:</span>
                            {SAMPLE_TRANSCRIPTS.map((sample, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => {
                                        setManualText(sample.text);
                                        if (!customCallId) setCustomCallId(`CALL_DEMO_${idx + 1}`);
                                    }}
                                    className="text-xs text-blue-600 hover:underline font-medium"
                                >
                                    Sample {idx + 1}
                                </button>
                            ))}
                        </div>
                    </div>
                    <textarea
                        rows={8}
                        value={manualText}
                        onChange={(e) => setManualText(e.target.value)}
                        placeholder="Paste multi-turn conversation transcript (e.g. Agent: ..., Customer: ...)"
                        className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
            )}

            <div className="mt-4 flex items-center gap-3">
                <button
                    onClick={handleUpload}
                    disabled={(mode === "file" && !file) || (mode === "text" && !manualText.trim()) || uploading}
                    className="px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-blue-700 transition shadow-sm"
                >
                    {uploading ? "Analyzing with AI..." : "Upload & Run Analytics"}
                </button>
                {uploading && (
                    <div className="flex-1">
                        <div className="h-2 bg-slate-200 rounded overflow-hidden">
                            <div
                                className="h-full bg-blue-600 transition-all duration-300"
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                            {progress}% {phase && `· ${phase}`}
                        </div>
                    </div>
                )}
            </div>

            {error && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                    {error}
                </div>
            )}

            {result && (
                <div className="mt-6 space-y-4">
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                        <div>
                            <div className="font-semibold text-emerald-800">✓ Analytics Complete & Stored</div>
                            <div className="text-sm text-emerald-700 mt-1">Call ID: <span className="font-mono font-bold">{result.call_id}</span></div>
                            {result.audio_metadata && (
                                <div className="text-xs text-emerald-600 mt-1">
                                    Duration: {result.audio_metadata.audio_duration_seconds?.toFixed(1)}s ·
                                    Dual channel: {String(result.audio_metadata.is_dual_channel)}
                                </div>
                            )}
                        </div>
                        <Link
                            href="/calls"
                            className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 transition"
                        >
                            Open in Call Explorer →
                        </Link>
                    </div>

                    {result.stages && (
                        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-sm font-semibold text-slate-700">
                                Pipeline Execution Breakdown
                            </div>
                            <div className="divide-y divide-slate-100 text-sm">
                                <div className="px-4 py-2 flex justify-between text-slate-600"><span>Transcription</span><span>{formatTime(result.stages.transcription_ms)}</span></div>
                                <div className="px-4 py-2 flex justify-between text-slate-600"><span>Diarization</span><span>{formatTime(result.stages.diarization_ms)}</span></div>
                                <div className="px-4 py-2 flex justify-between text-slate-600"><span>Analysis (Sentiment / SOP / Intent / CSAT)</span><span>{formatTime(result.stages.analysis_ms)}</span></div>
                                <div className="px-4 py-2 flex justify-between text-slate-600"><span>Persistence</span><span>{formatTime(result.stages.persistence_ms)}</span></div>
                                <div className="px-4 py-2 flex justify-between font-semibold text-slate-800 bg-slate-50"><span>Total Elapsed</span><span>{formatTime(result.stages.total_ms)}</span></div>
                            </div>
                        </div>
                    )}

                    {result.transcript && (
                        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-sm font-semibold text-slate-700">
                                Call Transcript
                            </div>
                            <pre className="p-4 text-xs font-mono text-slate-700 whitespace-pre-wrap max-h-80 overflow-y-auto bg-slate-50">
                                {result.transcript}
                            </pre>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
