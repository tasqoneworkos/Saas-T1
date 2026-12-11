"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Zap, Key, Webhook, Plug, Plus, Trash2, Sparkles, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AutomationIntegrationsWorkspaceProps {
  role: "admin" | "manager";
}

export function AutomationIntegrationsWorkspace({
  role,
}: AutomationIntegrationsWorkspaceProps) {
  const isAdmin = role === "admin";
  const [tab, setTab] = useState<"automation" | "api_keys" | "webhooks" | "integrations">("automation");
  const [rules, setRules] = useState<any[]>([]);
  const [apiKeys, setApiKeys] = useState<any[]>([]);
  const [endpoints, setEndpoints] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [connections, setConnections] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);

  const [ruleName, setRuleName] = useState("");
  const [triggerType, setTriggerType] = useState("task.created");
  const [actionType, setActionType] = useState("set_priority");
  const [actionValue, setActionValue] = useState("high");

  const [keyName, setKeyName] = useState("");
  const [hookName, setHookName] = useState("");
  const [hookUrl, setHookUrl] = useState("");
  const [provider, setProvider] = useState("github");

  const loadTab = useCallback(async () => {
    setError(null);
    try {
      if (tab === "automation") {
        const res = await fetch("/api/v1/automation/rules");
        const json = await res.json();
        if (json?.success) setRules(json.data || []);
        else setError(json.error || "Enable automation_engine flag to manage rules.");
      } else if (tab === "api_keys" && isAdmin) {
        const res = await fetch("/api/v1/public/keys");
        const json = await res.json();
        if (json?.success) setApiKeys(json.data || []);
        else setError(json.error || "Enable public_api flag to manage API keys.");
      } else if (tab === "webhooks" && isAdmin) {
        const res = await fetch("/api/v1/webhooks/endpoints");
        const json = await res.json();
        if (json?.success) {
          setEndpoints(json.data?.endpoints || []);
          setDeliveries(json.data?.deliveries || []);
        } else {
          setError(json.error || "Enable outgoing_webhooks flag to manage webhooks.");
        }
      } else if (tab === "integrations" && isAdmin) {
        const res = await fetch("/api/v1/integrations");
        const json = await res.json();
        if (json?.success) setConnections(json.data || []);
        else setError(json.error || "Enable integrations_hub flag to manage integrations.");
      }
    } catch {
      setError("Network error loading workspace settings.");
    }
  }, [tab, isAdmin]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const enableFlag = async (flagKey: string) => {
    try {
      const res = await fetch("/api/v1/org/features", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flagKey, enabled: true }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setError(json?.error || "Could not turn on this feature.");
        return;
      }
      await loadTab();
    } catch {
      setError("Network error updating feature flag.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <Zap className="h-6 w-6 text-indigo-600" />
          Automation, Public API & Integrations
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Trigger-condition-action rules, scoped REST API keys, HMAC webhooks with SSRF guard, and third-party connections.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: "automation", label: "Automation Rules", icon: Zap, adminOnly: false },
          { id: "api_keys", label: "Public API Keys", icon: Key, adminOnly: true },
          { id: "webhooks", label: "Webhooks & DLQ", icon: Webhook, adminOnly: true },
          { id: "integrations", label: "Integrations Hub", icon: Plug, adminOnly: true },
        ]
          .filter((t) => !t.adminOnly || isAdmin)
          .map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                  tab === t.id
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-300">
          <span>{error}</span>
          {isAdmin && (
            <Button
              size="sm"
              onClick={() =>
                enableFlag(
                  tab === "automation"
                    ? "automation_engine"
                    : tab === "api_keys"
                      ? "public_api"
                      : tab === "webhooks"
                        ? "outgoing_webhooks"
                        : "integrations_hub"
                )
              }
            >
              <Sparkles className="h-3.5 w-3.5 mr-1" /> Enable Feature Flag
            </Button>
          )}
        </div>
      )}

      {revealedSecret && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-xs space-y-1">
          <div className="font-bold text-emerald-800 dark:text-emerald-300">
            Copy Secret Now (shown once):
          </div>
          <code className="block font-mono break-all text-slate-900 dark:text-white">
            {revealedSecret}
          </code>
        </div>
      )}

      {tab === "automation" && !error && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap gap-2 items-center text-xs">
            <Input
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="Rule name (e.g. Escalate Urgent)"
              className="w-56"
            />
            <select
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-2"
            >
              <option value="task.created">task.created</option>
              <option value="task.updated">task.updated</option>
              <option value="task.status_changed">task.status_changed</option>
              <option value="task.comment_added">task.comment_added</option>
            </select>
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-2"
            >
              <option value="set_priority">Set Priority</option>
              <option value="set_status">Set Status</option>
              <option value="add_comment">Add Comment</option>
            </select>
            <Input
              value={actionValue}
              onChange={(e) => setActionValue(e.target.value)}
              placeholder="Action value"
              className="w-36"
            />
            <Button
              size="sm"
              onClick={async () => {
                if (!ruleName.trim()) return;
                const res = await fetch("/api/v1/automation/rules", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: ruleName.trim(),
                    triggerType,
                    condition: {},
                    action: { type: actionType, value: actionValue },
                  }),
                });
                if (res.ok) {
                  setRuleName("");
                  await loadTab();
                }
              }}
            >
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Rule
            </Button>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {rules.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-semibold">{r.name}</span> ·{" "}
                  <span className="font-mono text-indigo-600">{r.triggerType}</span> →{" "}
                  <span>
                    {r.action?.type} ({r.action?.value})
                  </span>{" "}
                  · Runs: {r.runCount}
                </div>
                <button
                  onClick={async () => {
                    await fetch(`/api/v1/automation/rules?ruleId=${r.id}`, {
                      method: "DELETE",
                    });
                    await loadTab();
                  }}
                  className="text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "api_keys" && isAdmin && !error && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap gap-2 items-center text-xs">
            <Input
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="API Key label (e.g. CI Bot)"
              className="w-64"
            />
            <Button
              size="sm"
              onClick={async () => {
                if (!keyName.trim()) return;
                const res = await fetch("/api/v1/public/keys", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: keyName.trim(),
                    scopes: ["tasks:read", "tasks:write"],
                    expiresInDays: 90,
                  }),
                });
                const json = await res.json();
                if (res.ok && json.data?.rawKey) {
                  setRevealedSecret(json.data.rawKey);
                  setKeyName("");
                  await loadTab();
                }
              }}
            >
              Generate Key
            </Button>
            <a
              href="/api/v1/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="text-indigo-600 font-semibold hover:underline ml-auto"
            >
              View OpenAPI Spec →
            </a>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {apiKeys.map((k) => (
              <div key={k.id} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-semibold">{k.name}</span>{" "}
                  <span className="font-mono text-slate-400">({k.keyPrefix}...)</span> ·{" "}
                  <span>{(k.scopes || []).join(", ")}</span>
                </div>
                {!k.revokedAt ? (
                  <button
                    onClick={async () => {
                      await fetch(`/api/v1/public/keys?keyId=${k.id}`, {
                        method: "DELETE",
                      });
                      await loadTab();
                    }}
                    className="text-rose-500"
                  >
                    Revoke
                  </button>
                ) : (
                  <span className="text-slate-400">Revoked</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "webhooks" && isAdmin && !error && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap gap-2 items-center text-xs">
            <Input
              value={hookName}
              onChange={(e) => setHookName(e.target.value)}
              placeholder="Webhook name"
              className="w-48"
            />
            <Input
              value={hookUrl}
              onChange={(e) => setHookUrl(e.target.value)}
              placeholder="https://example.com/webhooks/tasq"
              className="flex-1 min-w-[220px]"
            />
            <Button
              size="sm"
              onClick={async () => {
                if (!hookName.trim() || !hookUrl.trim()) return;
                const res = await fetch("/api/v1/webhooks/endpoints", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    mode: "outgoing",
                    name: hookName.trim(),
                    url: hookUrl.trim(),
                    events: ["task.created", "task.updated"],
                  }),
                });
                const json = await res.json();
                if (!res.ok) {
                  setError(json.error || "Failed to register webhook.");
                  return;
                }
                if (json.data?.signingSecret) {
                  setRevealedSecret(json.data.signingSecret);
                }
                setHookName("");
                setHookUrl("");
                await loadTab();
              }}
            >
              Register Outgoing Webhook
            </Button>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
            <div className="font-bold uppercase text-slate-400">
              Endpoints ({endpoints.length}) & Recent Deliveries ({deliveries.length})
            </div>
            {endpoints.map((ep) => (
              <div key={ep.id} className="flex items-center justify-between py-1">
                <span>
                  <strong>{ep.name}</strong> — {ep.url}
                </span>
                <button
                  onClick={async () => {
                    await fetch(`/api/v1/webhooks/endpoints?endpointId=${ep.id}`, {
                      method: "DELETE",
                    });
                    await loadTab();
                  }}
                  className="text-rose-500"
                >
                  Delete
                </button>
              </div>
            ))}
            {deliveries.map((d) => (
              <div key={d.id} className="flex items-center justify-between py-1 border-t border-slate-100 dark:border-slate-800">
                <span>
                  {d.eventType} · <strong>{d.status}</strong> (attempts: {d.attempts})
                </span>
                <button
                  onClick={async () => {
                    await fetch("/api/v1/webhooks/deliveries/replay", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ deliveryId: d.id }),
                    });
                    await loadTab();
                  }}
                  className="text-indigo-600 flex items-center gap-1"
                >
                  <RefreshCw className="h-3 w-3" /> Replay
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "integrations" && isAdmin && !error && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap gap-2 items-center text-xs">
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            >
              <option value="slack">Slack (2-Way & Slash Commands)</option>
              <option value="google_calendar">Google Calendar Sync</option>
              <option value="github">GitHub PR / Commit Link</option>
              <option value="gitlab">GitLab MR Sync</option>
              <option value="figma">Figma Unfurl</option>
              <option value="google_drive">Google Drive Unfurl</option>
              <option value="email_to_task">Email-to-Task Inbound</option>
            </select>
            <Button
              size="sm"
              onClick={async () => {
                await fetch("/api/v1/integrations", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    provider,
                    configJson: { enabledAt: new Date().toISOString() },
                  }),
                });
                await loadTab();
              }}
            >
              Connect Provider
            </Button>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {connections.map((c) => (
              <div key={c.id} className="py-2 flex items-center justify-between">
                <span className="font-semibold uppercase">{c.provider}</span>
                <button
                  onClick={async () => {
                    await fetch(`/api/v1/integrations?connectionId=${c.id}`, {
                      method: "DELETE",
                    });
                    await loadTab();
                  }}
                  className="text-rose-500"
                >
                  Disconnect
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
