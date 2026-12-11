"use client";

import React, { useCallback, useEffect, useState } from "react";
import { fetchWithSession } from "@/lib/http/authFetch";
import {
  MessageSquare,
  Hash,
  Lock,
  Send,
  Pin,
  Bookmark,
  CheckSquare,
  Plus,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ChatWorkspaceProps {
  role: "admin" | "manager" | "employee" | "guest";
}

export function ChatWorkspace({ role }: ChatWorkspaceProps) {
  const isGuest = role === "guest";
  const canManageGuests = role === "admin" || role === "manager";
  const [channels, setChannels] = useState<any[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [threadParent, setThreadParent] = useState<any | null>(null);
  const [threadMessages, setThreadMessages] = useState<any[]>([]);
  const [draft, setDraft] = useState("");
  const [threadDraft, setThreadDraft] = useState("");
  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelType, setNewChannelType] = useState<"public" | "private" | "dm">("public");
  const [guestEmail, setGuestEmail] = useState("");
  const [flagDisabled, setFlagDisabled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadChannels = useCallback(async () => {
    setError(null);
    try {
      const res = await fetchWithSession("/api/v1/chat/channels");
      const json = await res.json();
      if (res.status === 403 && String(json.error || "").includes("team_chat")) {
        setFlagDisabled(true);
        return;
      }
      if (!res.ok || !json.success) {
        setError(json.error || "Could not load channels right now.");
        return;
      }
      setFlagDisabled(false);
      const list = json.data || [];
      setChannels(list);
      if (list.length > 0 && !activeChannelId) {
        setActiveChannelId(list[0].id);
      }
    } catch {
      setError("Could not load channels right now. Please try again.");
    }
  }, [activeChannelId]);

  const loadMessages = useCallback(async () => {
    if (!activeChannelId) return;
    const res = await fetch(`/api/v1/chat/messages?channelId=${activeChannelId}`);
    const json = await res.json();
    if (json?.success) setMessages(json.data || []);
  }, [activeChannelId]);

  useEffect(() => {
    loadChannels();
  }, [loadChannels]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const loadThread = async (parentMsg: any) => {
    setThreadParent(parentMsg);
    const res = await fetch(
      `/api/v1/chat/messages?channelId=${parentMsg.channelId}&parentMessageId=${parentMsg.id}`
    );
    const json = await res.json();
    if (json?.success) setThreadMessages(json.data || []);
  };

  const sendMessage = async (e: React.FormEvent, parentId?: string | null) => {
    e.preventDefault();
    const text = (parentId ? threadDraft : draft).trim();
    if (!text || !activeChannelId) return;
    const res = await fetch("/api/v1/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channelId: activeChannelId,
        parentMessageId: parentId ?? null,
        body: text,
      }),
    });
    if (res.ok) {
      if (parentId) {
        setThreadDraft("");
        if (threadParent) await loadThread(threadParent);
      } else {
        setDraft("");
        await loadMessages();
      }
    }
  };

  const enableChatFlag = async () => {
    await fetch("/api/v1/org/features", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ flagKey: "team_chat", enabled: true }),
    });
    await loadChannels();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-indigo-600" />
            {isGuest ? "Guest Channel Portal" : "Team Chat & Channels"}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isGuest
              ? "Restricted guest workspace — strictly scoped to your invited channels."
              : "Channels, DMs, threads, @mentions, reactions, pins, and task conversion."}
          </p>
        </div>
      </div>

      {flagDisabled && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 p-5 flex items-center justify-between gap-4 text-xs">
          <span>Team Chat is turned off for your company right now.</span>
          {role === "admin" && (
            <Button size="sm" onClick={enableChatFlag}>
              <Sparkles className="h-3.5 w-3.5 mr-1" /> Turn On Team Chat
            </Button>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 px-4 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {!flagDisabled && !error && (
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 min-h-[520px]">
          {/* Channel sidebar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            {!isGuest && (
              <div className="space-y-2">
                <Input
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="New channel..."
                  className="text-xs h-8"
                />
                <div className="flex gap-1.5">
                  <select
                    value={newChannelType}
                    onChange={(e) => setNewChannelType(e.target.value as any)}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 text-xs"
                  >
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                    <option value="dm">DM</option>
                  </select>
                  <Button
                    size="sm"
                    onClick={async () => {
                      if (!newChannelName.trim()) return;
                      const res = await fetch("/api/v1/chat/channels", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          name: newChannelName.trim(),
                          channelType: newChannelType,
                        }),
                      });
                      if (res.ok) {
                        setNewChannelName("");
                        await loadChannels();
                      }
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase text-slate-400">
                Channels ({channels.length})
              </div>
              {channels.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => {
                    setActiveChannelId(ch.id);
                    setThreadParent(null);
                  }}
                  className={`w-full text-left flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium ${
                    activeChannelId === ch.id
                      ? "bg-indigo-600 text-white"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {ch.channelType === "private" ? (
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Hash className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">{ch.name}</span>
                </button>
              ))}
            </div>

            {canManageGuests && activeChannelId && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <UserPlus className="h-3 w-3" /> Invite Guest (14d)
                </div>
                <Input
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="guest@partner.com"
                  className="text-xs h-8"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={async () => {
                    if (!guestEmail.trim() || !activeChannelId) return;
                    const res = await fetch("/api/v1/guests", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        email: guestEmail.trim(),
                        channelIds: [activeChannelId],
                        expiresInDays: 14,
                      }),
                    });
                    if (res.ok) setGuestEmail("");
                    else {
                      const j = await res.json();
                      setError(j.error || "Enable guest_access flag first.");
                    }
                  }}
                >
                  Send Channel-Scoped Invite
                </Button>
              </div>
            )}
          </div>

          {/* Messages pane + optional thread */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3 overflow-y-auto max-h-[420px]">
              {messages.length === 0 ? (
                <p className="text-xs text-slate-400 py-10 text-center">
                  No messages yet. Start the conversation!
                </p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3 text-xs space-y-1.5 ${
                      m.isPinned
                        ? "bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900"
                        : "bg-slate-50/70 dark:bg-slate-800/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {m.senderName || "Member"}
                      </span>
                      <div className="flex items-center gap-2 text-slate-400">
                        <button
                          onClick={() => loadThread(m)}
                          className="hover:text-indigo-600"
                        >
                          Reply in Thread
                        </button>
                        {!isGuest && (
                          <>
                            <button
                              onClick={async () => {
                                await fetch("/api/v1/chat/messages", {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "pin",
                                    messageId: m.id,
                                    isPinned: !m.isPinned,
                                  }),
                                });
                                await loadMessages();
                              }}
                              title="Pin"
                            >
                              <Pin className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={async () => {
                                await fetch("/api/v1/chat/messages", {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "convert_to_task",
                                    messageId: m.id,
                                  }),
                                });
                              }}
                              title="Convert to Task"
                            >
                              <CheckSquare className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          onClick={async () => {
                            await fetch("/api/v1/chat/messages", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                action: "bookmark",
                                messageId: m.id,
                              }),
                            });
                          }}
                          title="Bookmark"
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                      {m.body}
                    </p>
                  </div>
                ))
              )}

              {threadParent && (
                <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20 p-3 space-y-2">
                  <div className="flex justify-between text-xs font-bold">
                    <span>Thread Replies</span>
                    <button onClick={() => setThreadParent(null)}>Close</button>
                  </div>
                  {threadMessages.map((tm) => (
                    <div key={tm.id} className="text-xs">
                      <strong>{tm.senderName || "Member"}:</strong> {tm.body}
                    </div>
                  ))}
                  <form onSubmit={(e) => sendMessage(e, threadParent.id)} className="flex gap-2">
                    <Input
                      value={threadDraft}
                      onChange={(e) => setThreadDraft(e.target.value)}
                      placeholder="Reply..."
                      className="text-xs h-8"
                    />
                    <Button size="sm" type="submit">
                      Reply
                    </Button>
                  </form>
                </div>
              )}
            </div>

            <form onSubmit={(e) => sendMessage(e, null)} className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message (use @name to mention)..."
                disabled={!activeChannelId}
              />
              <Button type="submit" disabled={!activeChannelId}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
