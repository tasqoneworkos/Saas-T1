"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, Clock, Globe, LifeBuoy, MessageSquare, Plus } from "lucide-react";
import { SupportedLocale, t } from "@/shared/i18n/translations";

interface QueueItem {
  id: string;
  name: string;
  canned_responses_json?: Array<{ title: string; body: string }>;
}

interface RequestItem {
  id: string;
  queue_id: string;
  subject: string;
  description: string;
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in_progress" | "resolved" | "closed";
  sla_due_at: string;
  slaBreached?: boolean;
}

interface CommentItem {
  id: string;
  body: string;
  is_internal: boolean;
  created_at: string;
}

export function ServiceDeskWorkspace({ role }: { role: "admin" | "manager" | "employee" }) {
  const [locale, setLocale] = useState<SupportedLocale>("en");
  const [queues, setQueues] = useState<QueueItem[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [selectedReqId, setSelectedReqId] = useState("");
  const [comments, setComments] = useState<CommentItem[]>([]);

  const [flagMsg, setFlagMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // New Queue
  const [newQueueName, setNewQueueName] = useState("");

  // New Request
  const [reqQueueId, setReqQueueId] = useState("");
  const [reqSubject, setReqSubject] = useState("");
  const [reqDescription, setReqDescription] = useState("");
  const [reqPriority, setReqPriority] = useState<"low" | "medium" | "high" | "urgent">("medium");

  // Comment
  const [commentBody, setCommentBody] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);

  // Notification Preferences
  const [digestFreq, setDigestFreq] = useState<"immediate" | "hourly" | "daily" | "off">("immediate");
  const [quietStart, setQuietStart] = useState("22:00");
  const [quietEnd, setQuietEnd] = useState("07:00");

  const isAgent = role === "admin" || role === "manager";

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedReqId) ?? null,
    [requests, selectedReqId]
  );

  const loadAll = useCallback(async () => {
    setErrorMsg(null);
    const qRes = await fetch("/api/v1/service-desk/queues", { cache: "no-store" });
    if (qRes.status === 403) {
      const qj = await qRes.json().catch(() => ({}));
      setFlagMsg(qj?.error || "Service Desk feature flag (service_desk) is disabled.");
      return;
    }
    setFlagMsg(null);
    if (qRes.ok) {
      const qList: QueueItem[] = (await qRes.json()).data ?? [];
      setQueues(qList);
      if (qList.length > 0 && !reqQueueId) setReqQueueId(qList[0].id);
    }

    const [rRes, pRes] = await Promise.all([
      fetch("/api/v1/service-desk/requests", { cache: "no-store" }),
      fetch("/api/v1/notifications/preferences", { cache: "no-store" }),
    ]);

    if (rRes.ok) {
      const rList: RequestItem[] = (await rRes.json()).data ?? [];
      setRequests(rList);
      if (rList.length > 0 && !selectedReqId) setSelectedReqId(rList[0].id);
    }
    if (pRes.ok) {
      const pref = (await pRes.json()).data;
      if (pref) {
        setDigestFreq(pref.digest_frequency ?? "immediate");
        setQuietStart(pref.quiet_hours_start ?? "22:00");
        setQuietEnd(pref.quiet_hours_end ?? "07:00");
        if (pref.preferred_locale === "hi") setLocale("hi");
      }
    }
  }, [reqQueueId, selectedReqId]);

  const loadComments = useCallback(async (requestId: string) => {
    if (!requestId) {
      setComments([]);
      return;
    }
    const res = await fetch(`/api/v1/service-desk/comments?requestId=${encodeURIComponent(requestId)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      setComments((await res.json()).data ?? []);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (selectedReqId) loadComments(selectedReqId);
  }, [selectedReqId, loadComments]);

  const handleCreateQueue = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/service-desk/queues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newQueueName.trim(),
        cannedResponsesJson: [
          { title: "Acknowledge", body: "Thanks for contacting support. We are reviewing your request." },
        ],
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to create queue.");
      return;
    }
    setNewQueueName("");
    setStatusMsg("Service queue created.");
    await loadAll();
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqQueueId) return;
    const res = await fetch("/api/v1/service-desk/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        queueId: reqQueueId,
        subject: reqSubject.trim(),
        description: reqDescription.trim(),
        priority: reqPriority,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to submit request.");
      return;
    }
    setReqSubject("");
    setReqDescription("");
    setStatusMsg("Service request submitted with SLA timer.");
    await loadAll();
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReqId || !commentBody.trim()) return;
    const res = await fetch("/api/v1/service-desk/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId: selectedReqId,
        body: commentBody.trim(),
        isInternal: isAgent ? isInternalNote : false,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to post comment.");
      return;
    }
    setCommentBody("");
    await loadComments(selectedReqId);
  };

  const handleSavePreferences = async (nextLocale: SupportedLocale = locale) => {
    setErrorMsg(null);
    const res = await fetch("/api/v1/notifications/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        digestFrequency: digestFreq,
        quietHoursStart: quietStart || null,
        quietHoursEnd: quietEnd || null,
        preferredLocale: nextLocale,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to save preferences.");
      return;
    }
    setLocale(nextLocale);
    setStatusMsg("Preferences & locale saved.");
  };

  if (flagMsg) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-amber-200">
        <div className="flex items-center gap-3">
          <LifeBuoy className="h-6 w-6 text-amber-400" />
          <h1 className="text-lg font-semibold">Help Desk is turned off</h1>
        </div>
        <p className="mt-2 text-sm text-amber-100/80">
          Help Desk is not turned on for your company right now. Ask your admin to turn it on in settings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex items-center gap-3">
          <LifeBuoy className="h-6 w-6 text-indigo-400" />
          <div>
            <h1 className="text-xl font-bold text-white">{t(locale, "serviceDesk.title")}</h1>
            <p className="text-xs text-slate-400">{t(locale, "serviceDesk.subtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-slate-400" />
          <button
            type="button"
            onClick={() => handleSavePreferences(locale === "en" ? "hi" : "en")}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200"
          >
            Locale: {locale.toUpperCase()}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Queues & Submit Request */}
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-4">
          {isAgent && (
            <form onSubmit={handleCreateQueue} className="flex gap-1.5">
              <input
                value={newQueueName}
                onChange={(e) => setNewQueueName(e.target.value)}
                placeholder="New queue (e.g. IT Helpdesk)"
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                required
              />
              <button
                type="submit"
                className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                {t(locale, "serviceDesk.createQueue")}
              </button>
            </form>
          )}

          <form onSubmit={handleSubmitRequest} className="space-y-2 border-t border-slate-800 pt-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t(locale, "serviceDesk.submitRequest")}
            </h2>
            <select
              value={reqQueueId}
              onChange={(e) => setReqQueueId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
            >
              {queues.length === 0 && <option value="">No queues available</option>}
              {queues.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.name}
                </option>
              ))}
            </select>
            <input
              value={reqSubject}
              onChange={(e) => setReqSubject(e.target.value)}
              placeholder="Request subject"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              required
            />
            <textarea
              rows={2}
              value={reqDescription}
              onChange={(e) => setReqDescription(e.target.value)}
              placeholder="Describe the issue..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white"
            />
            <div className="flex gap-2">
              <select
                value={reqPriority}
                onChange={(e) => setReqPriority(e.target.value as any)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
              <button
                type="submit"
                disabled={!reqQueueId}
                className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                Submit
              </button>
            </div>
          </form>

          {/* Quiet Hours & Digest */}
          <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-300">
              <Bell className="h-3.5 w-3.5 text-indigo-400" />
              {t(locale, "notifications.quietHours")}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <select
                value={digestFreq}
                onChange={(e) => setDigestFreq(e.target.value as any)}
                className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-white"
              >
                <option value="immediate">Immediate</option>
                <option value="hourly">Hourly</option>
                <option value="daily">Daily</option>
                <option value="off">Off</option>
              </select>
              <input
                value={quietStart}
                onChange={(e) => setQuietStart(e.target.value)}
                placeholder="22:00"
                className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-white"
              />
              <input
                value={quietEnd}
                onChange={(e) => setQuietEnd(e.target.value)}
                placeholder="07:00"
                className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => handleSavePreferences(locale)}
              className="w-full rounded-lg bg-slate-800 py-1.5 text-xs font-medium text-slate-200"
            >
              Save Notification Settings
            </button>
          </div>
        </div>

        {/* Center: Requests List */}
        <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Requests ({requests.length})
          </h2>
          {requests.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedReqId(r.id)}
              className={`w-full rounded-xl border p-3 text-left text-xs ${
                r.id === selectedReqId
                  ? "border-indigo-500 bg-indigo-500/10"
                  : "border-slate-800 bg-slate-950/70"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">{r.subject}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] ${
                    r.slaBreached
                      ? "bg-rose-500/20 text-rose-300"
                      : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {r.slaBreached ? t(locale, "serviceDesk.slaBreached") : t(locale, "serviceDesk.slaOnTrack")}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                <Clock className="h-3 w-3" />
                {r.priority} • {r.status} • Due {new Date(r.sla_due_at).toLocaleString()}
              </p>
            </button>
          ))}
          {requests.length === 0 && <p className="text-xs text-slate-500">No service requests yet.</p>}
        </div>

        {/* Right: Comments & Internal Notes */}
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-indigo-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Ticket Discussion
            </h2>
          </div>

          {selectedRequest && (
            <form onSubmit={handleAddComment} className="space-y-2">
              <textarea
                rows={3}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Write a reply..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white"
                required
              />
              {isAgent && (
                <label className="flex items-center gap-1.5 text-xs text-amber-300">
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(e) => setIsInternalNote(e.target.checked)}
                  />
                  {t(locale, "serviceDesk.internalNote")} (hidden from requester)
                </label>
              )}
              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-600 py-1.5 text-xs font-semibold text-white"
              >
                Post
              </button>
            </form>
          )}

          <div className="space-y-2">
            {comments.map((c) => (
              <div
                key={c.id}
                className={`rounded-xl border p-2.5 text-xs ${
                  c.is_internal
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-100"
                    : "border-slate-800 bg-slate-950/70 text-slate-200"
                }`}
              >
                <p className="mb-1 text-[10px] font-semibold uppercase text-slate-400">
                  {c.is_internal ? t(locale, "serviceDesk.internalNote") : t(locale, "serviceDesk.publicReply")}
                </p>
                <p>{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
