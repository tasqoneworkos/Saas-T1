"use client";

import React, { useState } from "react";
import { Bot, Search, Sparkles, Terminal } from "lucide-react";

export function AiParityWorkspace({ role }: { role: "admin" | "manager" | "employee" }) {
  const [tab, setTab] = useState<"qa" | "summarize" | "tql" | "m2t">("qa");
  const [query, setQuery] = useState("");
  const [summaryType, setSummaryType] = useState<"task" | "doc" | "message" | "sprint" | "standup" | "catchup">("standup");
  const [targetId, setTargetId] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [result, setResult] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [flagMsg, setFlagMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const runAction = async (payload: Record<string, unknown>) => {
    setLoading(true);
    setErrorMsg(null);
    setFlagMsg(null);
    try {
      const res = await fetch("/api/v1/ai/parity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 403 || String(json?.error || "").toLowerCase().includes("flag")) {
          setFlagMsg(json?.error || "AI Parity feature flag (ai_parity) is disabled for this organization.");
        } else {
          setErrorMsg(json?.error || "AI request failed.");
        }
        return;
      }
      setResult(json.data);
    } finally {
      setLoading(false);
    }
  };

  if (flagMsg) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-amber-200">
        <div className="flex items-center gap-3">
          <Sparkles className="h-6 w-6 text-amber-400" />
          <h1 className="text-lg font-semibold">AI Helper is turned off</h1>
        </div>
        <p className="mt-2 text-sm text-amber-100/80">
          AI Helper is not turned on for your company right now. Ask your admin to turn it on in settings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex items-center gap-3">
          <Bot className="h-6 w-6 text-indigo-400" />
          <div>
            <h1 className="text-xl font-bold text-white">Workspace AI Copilot</h1>
            <p className="text-xs text-slate-400">
              Hybrid pgvector + keyword Q&A with citations, summaries, NL-to-TQL & message-to-task ({role}) — Ephemeral Huddles/Clips strictly excluded
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {(
            [
              ["qa", "Hybrid Q&A"],
              ["summarize", "Summaries"],
              ["tql", "NL-to-TQL"],
              ["m2t", "Msg-to-Task"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setResult(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                tab === id ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
        {tab === "qa" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction({ action: "qa", query, topK: 5 });
            }}
            className="flex gap-2"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask a question across tasks, docs, and channels..."
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
            >
              <Search className="h-3.5 w-3.5" />
              {loading ? "Thinking..." : "Ask AI"}
            </button>
          </form>
        )}

        {tab === "summarize" && (
          <div className="flex flex-wrap gap-2">
            <select
              value={summaryType}
              onChange={(e) => setSummaryType(e.target.value as any)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="standup">Daily Standup</option>
              <option value="catchup">Catch-Up Digest</option>
              <option value="sprint">Sprint Summary</option>
              <option value="task">Task History</option>
              <option value="doc">Doc Page (Target ID)</option>
              <option value="message">Channel Thread (Target ID)</option>
            </select>
            <input
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              placeholder="Optional Doc/Channel UUID"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                runAction({
                  action: "summarize",
                  targetType: summaryType,
                  ...(targetId.trim() ? { targetId: targetId.trim() } : {}),
                })
              }
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
            >
              {loading ? "Summarizing..." : "Generate Summary"}
            </button>
          </div>
        )}

        {tab === "tql" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction({ action: "nl_to_tql", query });
            }}
            className="flex gap-2"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. high priority overdue tasks assigned to me"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
            >
              <Terminal className="h-3.5 w-3.5" />
              Compile TQL
            </button>
          </form>
        )}

        {tab === "m2t" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction({ action: "message_to_task", messageBody });
            }}
            className="space-y-2"
          >
            <textarea
              rows={3}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Paste a chat message to extract a structured task draft..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs text-white"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Extract Task Draft
            </button>
          </form>
        )}

        {result && (
          <pre className="max-h-80 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200">
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
