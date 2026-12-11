"use client";

import React, { useCallback, useEffect, useState } from "react";
import { fetchWithSession } from "@/lib/http/authFetch";
import {
  BarChart3,
  Download,
  Clock,
  Users,
  ShieldAlert,
  Sparkles,
  Bookmark,
  Bell,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ReportsWorkspaceProps {
  role: "admin" | "manager" | "employee";
}

export function ReportsWorkspace({ role }: ReportsWorkspaceProps) {
  const canShare = role === "admin" || role === "manager";
  const [agile, setAgile] = useState<any>(null);
  const [flowData, setFlowData] = useState<any>(null);
  const [savedReports, setSavedReports] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [customRows, setCustomRows] = useState<Array<{ group: string; value: number }>>([]);
  const [groupBy, setGroupBy] = useState<"status" | "priority" | "issueType" | "projectId">("status");
  const [metric, setMetric] = useState<"count" | "storyPoints" | "timeSpentMinutes">("count");
  const [reportName, setReportName] = useState("");
  const [flagDisabled, setFlagDisabled] = useState(false);
  const [enablingFlag, setEnablingFlag] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [agRes, flRes, cuRes, scRes] = await Promise.all([
        fetchWithSession("/api/v1/reports/agile"),
        fetchWithSession("/api/v1/reports/flow"),
        fetchWithSession("/api/v1/reports/custom"),
        fetchWithSession("/api/v1/reports/schedules"),
      ]);
      const parseSafe = async (res: Response) => {
        try {
          return await res.json();
        } catch {
          return null;
        }
      };
      const [agJson, flJson, cuJson, scJson] = await Promise.all([
        parseSafe(agRes),
        parseSafe(flRes),
        parseSafe(cuRes),
        parseSafe(scRes),
      ]);
      if (agRes.status === 403 && String(agJson?.error || "").includes("analytics_reports")) {
        setFlagDisabled(true);
        return;
      }
      setFlagDisabled(false);
      if (agJson?.success) setAgile(agJson.data);
      if (flJson?.success) setFlowData(flJson.data);
      if (cuJson?.success) setSavedReports(cuJson.data || []);
      if (scJson?.success) setSchedules(scJson.data || []);
      if (!agRes.ok && !flRes.ok) {
        setError("Could not load reports right now. Please try again.");
      }
    } catch {
      setError("Could not load reports right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleEnableFlag = async () => {
    setEnablingFlag(true);
    try {
      const res = await fetch("/api/v1/org/features", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flagKey: "analytics_reports", enabled: true }),
      });
      if (res.ok) await loadAll();
    } finally {
      setEnablingFlag(false);
    }
  };

  const runCustomReport = async (format: "json" | "csv") => {
    setError(null);
    const res = await fetch("/api/v1/reports/custom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "run", config: { groupBy, metric }, format }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Failed to run report.");
      return;
    }
    setCustomRows(json.data?.rows || []);
    if (format === "csv" && json.data?.csv) {
      const blob = new Blob([json.data.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tasq-report-${groupBy}-${metric}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const saveCustomReport = async () => {
    if (!reportName.trim()) return;
    const res = await fetch("/api/v1/reports/custom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "save",
        name: reportName.trim(),
        reportType: "custom",
        config: { groupBy, metric },
        isShared: canShare,
      }),
    });
    if (res.ok) {
      setReportName("");
      await loadAll();
    }
  };

  const scheduleReport = async (reportId: string) => {
    await fetch("/api/v1/reports/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId, frequency: "weekly" }),
    });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <BarChart3 className="h-6 w-6 text-indigo-600" />
          Reporting, KPIs & Agile Analytics
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Burndown, burnup, sprint velocity, cumulative flow, lead/cycle time, workload utilization, and custom CSV reports.
        </p>
      </div>

      {flagDisabled && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 dark:border-amber-900/60 dark:bg-amber-950/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">
                Team Reports are turned off right now
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Ask your admin to turn on Team Reports to see charts and progress summaries.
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
              {enablingFlag ? "Turning On..." : "Turn On Team Reports"}
            </Button>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {!loading && !flagDisabled && flowData && agile && (
        <>
          {/* Flow KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "Team Velocity", value: `${agile.teamVelocityDays}d` },
              { label: "Avg Lead Time", value: `${flowData.flow.avgLeadTimeHours}h` },
              { label: "Avg Cycle Time", value: `${flowData.flow.avgCycleTimeHours}h` },
              { label: "14d Throughput", value: String(flowData.flow.throughputLast14Days) },
              { label: "Active WIP (Aging)", value: `${flowData.flow.wipCount} (${flowData.flow.agingWipCount})` },
              { label: "Reopen Rate", value: `${flowData.flow.reopenRatePercent}%` },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
              >
                <div className="text-[11px] font-medium text-slate-500">{kpi.label}</div>
                <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          {/* Agile Charts: Burndown & Velocity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-600" />
                Sprint Burndown ({agile.selectedSprint?.name})
              </h2>
              <div className="space-y-1.5 text-xs">
                {(agile.burndown || []).slice(-7).map((b: any) => (
                  <div key={b.date} className="flex items-center gap-3">
                    <span className="w-24 font-mono text-slate-500">{b.date}</span>
                    <div className="flex-1 h-2 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-indigo-600"
                        style={{
                          width: `${Math.min(100, b.actualRemaining * 10)}%`,
                        }}
                      />
                    </div>
                    <span className="w-24 text-right text-slate-600 dark:text-slate-300">
                      {b.actualRemaining} / {b.idealRemaining} ideal
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="h-4 w-4 text-emerald-600" />
                Team Workload & Utilization
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {(flowData.workload || []).length === 0 ? (
                  <p className="text-slate-400 py-4">No assigned tasks yet.</p>
                ) : (
                  flowData.workload.map((w: any) => (
                    <div key={w.userId} className="py-2 flex items-center justify-between">
                      <span className="font-medium text-slate-900 dark:text-white">
                        {w.name}
                      </span>
                      <span className="text-slate-500">
                        {w.activeCount} active ({w.activePoints} pts) · {w.completedCount} done
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Custom Report Builder + Saved & Scheduled Reports */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Custom Report Builder & CSV Export
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value as typeof groupBy)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
                >
                  <option value="status">Group by Status</option>
                  <option value="priority">Group by Priority</option>
                  <option value="issueType">Group by Issue Type</option>
                  <option value="projectId">Group by Project</option>
                </select>
                <select
                  value={metric}
                  onChange={(e) => setMetric(e.target.value as typeof metric)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
                >
                  <option value="count">Task Count</option>
                  <option value="storyPoints">Story Points</option>
                  <option value="timeSpentMinutes">Time Spent (mins)</option>
                </select>
                <Button size="sm" onClick={() => runCustomReport("json")}>
                  Run Report
                </Button>
                <Button size="sm" variant="outline" onClick={() => runCustomReport("csv")}>
                  <Download className="h-3.5 w-3.5 mr-1" /> Export CSV
                </Button>
              </div>
            </div>

            {customRows.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                {customRows.map((r) => (
                  <div
                    key={r.group}
                    className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs flex justify-between"
                  >
                    <span className="capitalize font-medium">{r.group}</span>
                    <span className="font-bold text-indigo-600">{r.value}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <Input
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
                placeholder="Save report name..."
                className="w-56"
              />
              <Button size="sm" variant="outline" onClick={saveCustomReport}>
                <Bookmark className="h-3.5 w-3.5 mr-1" /> Save Report
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-xs">
              <div className="space-y-1.5">
                <div className="font-bold uppercase text-slate-400">
                  Saved Reports ({savedReports.length})
                </div>
                {savedReports.map((sr) => (
                  <div key={sr.id} className="flex items-center justify-between py-1">
                    <span className="font-medium">{sr.name}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => scheduleReport(sr.id)}
                        title="Schedule weekly email"
                        className="text-indigo-600 hover:underline flex items-center gap-1"
                      >
                        <Bell className="h-3.5 w-3.5" /> Weekly
                      </button>
                      <button
                        onClick={async () => {
                          await fetch(`/api/v1/reports/custom?reportId=${sr.id}`, {
                            method: "DELETE",
                          });
                          await loadAll();
                        }}
                        className="text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <div className="font-bold uppercase text-slate-400">
                  Active Schedules ({schedules.length})
                </div>
                {schedules.map((sc) => (
                  <div key={sc.id} className="flex items-center justify-between py-1">
                    <span className="capitalize">{sc.frequency} report digest</span>
                    <button
                      onClick={async () => {
                        await fetch(`/api/v1/reports/schedules?scheduleId=${sc.id}`, {
                          method: "DELETE",
                        });
                        await loadAll();
                      }}
                      className="text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
