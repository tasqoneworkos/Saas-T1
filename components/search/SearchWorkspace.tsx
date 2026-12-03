"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search, Bookmark, Bell, Plus, Trash2, Sparkles, ShieldAlert, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  FilterSubscription,
  RecentSearch,
  SavedFilter,
  SearchHit,
  SearchScope,
} from "@/domains/search/entities/SearchTypes";

interface SearchWorkspaceProps {
  role: "admin" | "manager" | "employee";
}

interface BuilderRule {
  field: string;
  op: string;
  value: string;
}

export function SearchWorkspace({ role }: SearchWorkspaceProps) {
  const canShare = role === "admin" || role === "manager";
  const [mode, setMode] = useState<"fts" | "tql">("tql");
  const [query, setQuery] = useState("status != completed AND priority in (high, urgent)");
  const [scope, setScope] = useState<SearchScope>("all");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [recents, setRecents] = useState<RecentSearch[]>([]);
  const [filters, setFilters] = useState<SavedFilter[]>([]);
  const [subscriptions, setSubscriptions] = useState<FilterSubscription[]>([]);
  const [loading, setLoading] = useState(false);
  const [flagDisabled, setFlagDisabled] = useState(false);
  const [enablingFlag, setEnablingFlag] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [rules, setRules] = useState<BuilderRule[]>([
    { field: "status", op: "!=", value: "completed" },
    { field: "priority", op: "=", value: "high" },
  ]);
  const [saveName, setSaveName] = useState("");
  const [saveShared, setSaveShared] = useState(false);
  const [saveQuick, setSaveQuick] = useState(true);

  const loadSavedAndSubs = useCallback(async () => {
    try {
      const [fRes, sRes] = await Promise.all([
        fetch("/api/v1/search/filters"),
        fetch("/api/v1/search/subscriptions"),
      ]);
      const [fJson, sJson] = await Promise.all([fRes.json(), sRes.json()]);
      if (fRes.status === 403 && String(fJson.error || "").includes("advanced_search")) {
        setFlagDisabled(true);
        return;
      }
      setFlagDisabled(false);
      if (fJson?.success) setFilters(fJson.data || []);
      if (sJson?.success) setSubscriptions(sJson.data || []);
    } catch {
      // ignore initial
    }
  }, []);

  useEffect(() => {
    loadSavedAndSubs();
  }, [loadSavedAndSubs]);

  const runSearch = async (overrideQuery?: string, overrideMode?: "fts" | "tql") => {
    const activeQ = (overrideQuery ?? query).trim();
    const activeMode = overrideMode ?? mode;
    if (!activeQ) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        scope,
        limit: "50",
        ...(activeMode === "tql" ? { tql: activeQ } : { q: activeQ }),
      });
      const res = await fetch(`/api/v1/search?${params.toString()}`);
      const json = await res.json();
      if (res.status === 403 && String(json.error || "").includes("advanced_search")) {
        setFlagDisabled(true);
        return;
      }
      if (!res.ok || !json.success) {
        setError(json.error || "Search failed.");
        return;
      }
      setHits(json.data?.hits || []);
      setRecents(json.data?.recentSearches || []);
    } catch {
      setError("Network error executing search.");
    } finally {
      setLoading(false);
    }
  };

  const handleEnableFlag = async () => {
    setEnablingFlag(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/org/features", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flagKey: "advanced_search", enabled: true }),
      });
      if (res.ok) {
        await loadSavedAndSubs();
      }
    } finally {
      setEnablingFlag(false);
    }
  };

  const applyBuilderToTql = () => {
    const compiled = rules
      .filter((r) => r.value.trim())
      .map((r) => {
        const val = r.value.trim();
        const quoted = /\s/.test(val) && !val.startsWith("(") ? `"${val}"` : val;
        return `${r.field} ${r.op} ${quoted}`;
      })
      .join(" AND ");
    if (compiled) {
      setMode("tql");
      setQuery(compiled);
    }
  };

  const handleSaveFilter = async () => {
    if (!saveName.trim()) return;
    setError(null);
    const res = await fetch("/api/v1/search/filters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: saveName.trim(),
        tqlQuery: query.trim(),
        filterJson: { rules },
        isShared: canShare ? saveShared : false,
        isQuickFilter: saveQuick,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Failed to save filter.");
      return;
    }
    setSaveName("");
    await loadSavedAndSubs();
  };

  const handleSubscribe = async (filterId: string) => {
    const res = await fetch("/api/v1/search/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filterId, frequency: "daily" }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Failed to subscribe.");
      return;
    }
    await loadSavedAndSubs();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <Search className="h-6 w-6 text-indigo-600" />
          Global Search & TQL Filter Builder
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Full-text search across tasks, comments, files, and projects, or run structured TQL queries.
        </p>
      </div>

      {flagDisabled && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 dark:border-amber-900/60 dark:bg-amber-950/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">
                Global Search & TQL (advanced_search) is disabled for your organization
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Per-organization rollout guard keeps Phase 2 search disabled by default until enabled by an Admin.
              </p>
            </div>
          </div>
          {role === "admin" && (
            <Button
              onClick={handleEnableFlag}
              disabled={enablingFlag}
              className="bg-amber-600 hover:bg-amber-700 text-white shrink-0"
            >
              <Sparkles className="h-4 w-4 mr-1.5" />
              {enablingFlag ? "Enabling..." : "Enable Advanced Search"}
            </Button>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {!flagDisabled && (
        <>
          {/* Search Bar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <button
                  onClick={() => setMode("tql")}
                  className={`px-3 py-1.5 rounded-lg font-semibold ${
                    mode === "tql"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  TQL Query Mode
                </button>
                <button
                  onClick={() => setMode("fts")}
                  className={`px-3 py-1.5 rounded-lg font-semibold ${
                    mode === "fts"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Global Full-Text Search
                </button>
              </div>
              {mode === "fts" && (
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as SearchScope)}
                  className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
                >
                  <option value="all">All Entities</option>
                  <option value="tasks">Tasks</option>
                  <option value="comments">Comments</option>
                  <option value="files">Files</option>
                  <option value="projects">Projects</option>
                </select>
              )}
            </div>

            <div className="flex gap-2">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") runSearch();
                }}
                placeholder={
                  mode === "tql"
                    ? 'assignee = me() AND priority in (high, urgent) AND due <= +7d'
                    : "Search across tasks, comments, attachments, and projects..."
                }
                className="font-mono text-xs"
              />
              <Button onClick={() => runSearch()} disabled={loading}>
                {loading ? "Searching..." : "Search"}
              </Button>
            </div>

            {/* Quick Filters */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">Quick Filters:</span>
              <button
                onClick={() => {
                  const q = "assignee = me() AND status != completed";
                  setMode("tql");
                  setQuery(q);
                  runSearch(q, "tql");
                }}
                className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 hover:border-indigo-400"
              >
                My Open Issues
              </button>
              <button
                onClick={() => {
                  const q = "priority in (high, urgent) AND status != completed";
                  setMode("tql");
                  setQuery(q);
                  runSearch(q, "tql");
                }}
                className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 hover:border-indigo-400"
              >
                High / Urgent Open
              </button>
              {filters
                .filter((f) => f.isQuickFilter)
                .map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      setMode("tql");
                      setQuery(f.tqlQuery);
                      runSearch(f.tqlQuery, "tql");
                    }}
                    className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-medium"
                  >
                    {f.name}
                  </button>
                ))}
            </div>
          </div>

          {/* Visual Filter Builder */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase text-slate-500">
                Visual Filter Builder
              </h2>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setRules((r) => [...r, { field: "priority", op: "=", value: "medium" }])
                  }
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Clause
                </Button>
                <Button size="sm" onClick={applyBuilderToTql}>
                  Compile to TQL
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              {rules.map((r, idx) => (
                <div key={idx} className="flex flex-wrap gap-2 items-center text-xs">
                  <select
                    value={r.field}
                    onChange={(e) =>
                      setRules((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, field: e.target.value } : item))
                      )
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
                  >
                    <option value="status">status</option>
                    <option value="priority">priority</option>
                    <option value="type">type</option>
                    <option value="project">project</option>
                    <option value="assignee">assignee</option>
                    <option value="points">points</option>
                    <option value="due">due</option>
                    <option value="text">text</option>
                  </select>
                  <select
                    value={r.op}
                    onChange={(e) =>
                      setRules((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, op: e.target.value } : item))
                      )
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
                  >
                    <option value="=">=</option>
                    <option value="!=">!=</option>
                    <option value="~">~ (contains)</option>
                    <option value=">=">&gt;=</option>
                    <option value="<=">&lt;=</option>
                  </select>
                  <Input
                    value={r.value}
                    onChange={(e) =>
                      setRules((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item))
                      )
                    }
                    className="flex-1 min-w-[140px]"
                    placeholder="Value (e.g. completed, me(), +7d)"
                  />
                  <button
                    onClick={() => setRules((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-rose-500 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Save Filter */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3 text-xs">
              <Input
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="Save current filter as..."
                className="w-56"
              />
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={saveQuick}
                  onChange={(e) => setSaveQuick(e.target.checked)}
                />
                Quick Filter
              </label>
              {canShare && (
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={saveShared}
                    onChange={(e) => setSaveShared(e.target.checked)}
                  />
                  Share with Org
                </label>
              )}
              <Button size="sm" variant="outline" onClick={handleSaveFilter}>
                <Bookmark className="h-3.5 w-3.5 mr-1" /> Save Filter
              </Button>
            </div>
          </div>

          {/* Results + Saved Filters + Recent Searches */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-xs font-bold uppercase text-slate-500">
                Search Results ({hits.length})
              </h2>
              {hits.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  Run a FTS or TQL search above to see matching tasks, comments, files, and projects.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {hits.map((h) => (
                    <div
                      key={`${h.entityType}-${h.id}`}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {h.issueKey ? `${h.issueKey} — ` : ""}
                          {h.title}
                        </div>
                        {h.subtitle && (
                          <div className="text-slate-500 text-[11px]">{h.subtitle}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {h.priority && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 capitalize">
                            {h.priority}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 uppercase text-[10px]">
                          {h.entityType}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase text-slate-500">
                  Saved Filters ({filters.length})
                </h3>
                {filters.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 text-xs py-1"
                  >
                    <button
                      onClick={() => {
                        setMode("tql");
                        setQuery(f.tqlQuery);
                        runSearch(f.tqlQuery, "tql");
                      }}
                      className="truncate text-left font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {f.name}
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleSubscribe(f.id)}
                        title="Subscribe to daily digest"
                        className="text-slate-400 hover:text-indigo-600"
                      >
                        <Bell className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          await fetch(`/api/v1/search/filters?filterId=${f.id}`, {
                            method: "DELETE",
                          });
                          await loadSavedAndSubs();
                        }}
                        className="text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase text-slate-500">
                  Active Email Subscriptions ({subscriptions.length})
                </h3>
                {subscriptions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between text-xs py-1"
                  >
                    <span className="capitalize text-slate-600 dark:text-slate-300">
                      {s.frequency} digest
                    </span>
                    <button
                      onClick={async () => {
                        await fetch(`/api/v1/search/subscriptions?subId=${s.id}`, {
                          method: "DELETE",
                        });
                        await loadSavedAndSubs();
                      }}
                      className="text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {recents.length > 0 && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> Recent Searches
                  </h3>
                  {recents.slice(0, 6).map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setQuery(r.queryText)}
                      className="block w-full text-left truncate text-xs text-slate-600 dark:text-slate-300 hover:text-indigo-600"
                    >
                      {r.queryText}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
