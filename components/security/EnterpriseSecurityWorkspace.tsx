"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FeatureDisabledCard } from "@/components/ui/FeatureDisabledCard";
import { Download, KeyRound, Lock, Shield, Trash2, UserCheck } from "lucide-react";

interface CustomRole {
  id: string;
  name: string;
  baseRole: "manager" | "employee";
  permissions: string[];
}

interface SecuritySession {
  id: string;
  user_id: string;
  ip_address: string | null;
  user_agent: string | null;
  last_seen_at: string;
}

const ALL_PERMISSIONS = [
  "tasks.create",
  "tasks.edit",
  "tasks.delete",
  "projects.manage",
  "sprints.manage",
  "docs.manage",
  "reports.export",
  "chat.moderate",
  "automation.manage",
  "security.view_audit",
];

export function EnterpriseSecurityWorkspace() {
  const [flagMsg, setFlagMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Org Security Policy
  const [requireMfa, setRequireMfa] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState(480);
  const [cidrsText, setCidrsText] = useState("");
  const [retentionDays, setRetentionDays] = useState(365);
  const [guestMaxDays, setGuestMaxDays] = useState(30);
  const [googleSso, setGoogleSso] = useState(false);
  const [microsoftSso, setMicrosoftSso] = useState(false);
  const [scimEnabled, setScimEnabled] = useState(false);

  // Custom Roles
  const [roles, setRoles] = useState<CustomRole[]>([]);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleBase, setNewRoleBase] = useState<"manager" | "employee">("employee");
  const [selectedPerms, setSelectedPerms] = useState<string[]>(["tasks.create", "tasks.edit"]);

  // MFA
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [enrollSecret, setEnrollSecret] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [totpCode, setTotpCode] = useState("");

  // Sessions & Audit
  const [sessions, setSessions] = useState<SecuritySession[]>([]);
  const [auditRows, setAuditRows] = useState<any[]>([]);
  const [auditActionFilter, setAuditActionFilter] = useState("");

  const loadAll = useCallback(async () => {
    setErrorMsg(null);
    try {
      const pRes = await fetch("/api/v1/security/policies", { cache: "no-store" });
      if (pRes.status === 403) {
        const pj = await pRes.json().catch(() => ({}));
        setFlagMsg(pj?.error || "Enterprise Security feature flag (enterprise_security) is disabled.");
        return;
      }
      setFlagMsg(null);
      if (pRes.ok) {
        const pj = await pRes.json();
        const d = pj.data;
        setRequireMfa(Boolean(d.requireMfa));
        setSessionTimeout(d.sessionTimeoutMinutes ?? 480);
        setCidrsText((d.ipAllowlistCidrs ?? []).join(", "));
        setRetentionDays(d.dataRetentionDays ?? 365);
        setGuestMaxDays(d.guestMaxExpiryDays ?? 30);
        setGoogleSso(Boolean(d.ssoConfig?.googleEnabled));
        setMicrosoftSso(Boolean(d.ssoConfig?.microsoftEnabled));
        setScimEnabled(Boolean(d.ssoConfig?.scimEnabled));
      }

      const [rRes, mRes, sRes, aRes] = await Promise.all([
        fetch("/api/v1/security/roles", { cache: "no-store" }),
        fetch("/api/v1/security/mfa", { cache: "no-store" }),
        fetch("/api/v1/security/sessions", { cache: "no-store" }),
        fetch("/api/v1/security/audit?limit=50", { cache: "no-store" }),
      ]);

      if (rRes.ok) setRoles((await rRes.json()).data ?? []);
      if (mRes.ok) setMfaEnabled(Boolean((await mRes.json()).data?.enabled));
      if (sRes.ok) setSessions((await sRes.json()).data ?? []);
      if (aRes.ok) setAuditRows((await aRes.json()).data?.rows ?? []);
    } catch {
      setErrorMsg("Network error loading Enterprise Security settings.");
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const cidrs = cidrsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const res = await fetch("/api/v1/security/policies", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requireMfa,
          sessionTimeoutMinutes: Number(sessionTimeout),
          ipAllowlistCidrs: cidrs,
          dataRetentionDays: Number(retentionDays),
          guestMaxExpiryDays: Number(guestMaxDays),
          ssoConfig: {
            googleEnabled: googleSso,
            microsoftEnabled: microsoftSso,
            scimEnabled,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error || "Failed to update security policy.");
        return;
      }
      setStatusMsg("Organization security policy saved.");
    } catch {
      setErrorMsg("Network error saving security policy.");
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch("/api/v1/security/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newRoleName.trim(),
        baseRole: newRoleBase,
        permissions: selectedPerms,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to create custom role.");
      return;
    }
    setNewRoleName("");
    setStatusMsg("Custom role created.");
    await loadAll();
  };

  const handleEnrollMfa = async () => {
    const res = await fetch("/api/v1/security/mfa", { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to start MFA enrollment.");
      return;
    }
    setEnrollSecret(json.data.secret);
    setRecoveryCodes(json.data.recoveryCodes ?? []);
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/security/mfa", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: totpCode.trim() }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Invalid TOTP code.");
      return;
    }
    setMfaEnabled(true);
    setEnrollSecret(null);
    setTotpCode("");
    setStatusMsg("TOTP MFA verified and enabled.");
  };

  const handleExportAuditCsv = async () => {
    const q = auditActionFilter
      ? `?action=${encodeURIComponent(auditActionFilter)}&limit=200`
      : "?limit=200";
    const res = await fetch(`/api/v1/security/audit${q}`, { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) return;
    const blob = new Blob([json.data.csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tasq-one-security-audit.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (flagMsg) {
    return (
      <FeatureDisabledCard
        title="Security & Access is turned off"
        flagKey="enterprise_security"
        canEnable
        onEnabled={loadAll}
        icon={<Shield className="h-6 w-6 text-amber-500" />}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6 text-indigo-400" />
          <div>
            <h1 className="text-xl font-bold text-white">Enterprise Security & Governance</h1>
            <p className="text-xs text-slate-400">
              TOTP MFA, IPv4 CIDR allowlists, custom role permission matrix, session revocation & audit CSV export
            </p>
          </div>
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Org Security Policies */}
        <form onSubmit={handleSavePolicy} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">Organization Policies & SSO</h2>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-200">
            <input type="checkbox" checked={requireMfa} onChange={(e) => setRequireMfa(e.target.checked)} />
            Enforce TOTP MFA for all workspace members
          </label>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="text-slate-400">
              Session Timeout (min)
              <input
                type="number"
                value={sessionTimeout}
                onChange={(e) => setSessionTimeout(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-white"
              />
            </label>
            <label className="text-slate-400">
              Retention (days)
              <input
                type="number"
                value={retentionDays}
                onChange={(e) => setRetentionDays(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-white"
              />
            </label>
            <label className="text-slate-400">
              Guest Max (days)
              <input
                type="number"
                value={guestMaxDays}
                onChange={(e) => setGuestMaxDays(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-white"
              />
            </label>
          </div>

          <label className="block text-xs text-slate-400">
            IPv4 CIDR Allowlist (comma-separated, leave blank to allow all)
            <input
              value={cidrsText}
              onChange={(e) => setCidrsText(e.target.value)}
              placeholder="203.0.113.0/24, 198.51.100.10/32"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
            />
          </label>

          <div className="flex flex-wrap gap-4 text-xs text-slate-300">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={googleSso} onChange={(e) => setGoogleSso(e.target.checked)} />
              Google OAuth
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={microsoftSso} onChange={(e) => setMicrosoftSso(e.target.checked)} />
              Microsoft OAuth
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={scimEnabled} onChange={(e) => setScimEnabled(e.target.checked)} />
              SAML / SCIM Ready
            </label>
          </div>

          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">
            Save Policies
          </button>
        </form>

        {/* TOTP MFA */}
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-white">Your TOTP MFA</h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                mfaEnabled ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-800 text-slate-400"
              }`}
            >
              {mfaEnabled ? "Enabled" : "Not Enrolled"}
            </span>
          </div>

          {!enrollSecret && (
            <button
              type="button"
              onClick={handleEnrollMfa}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              {mfaEnabled ? "Rotate TOTP Secret" : "Enroll TOTP Authenticator"}
            </button>
          )}

          {enrollSecret && (
            <form onSubmit={handleVerifyMfa} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs">
              <p className="text-slate-300">
                Secret: <code className="text-indigo-300">{enrollSecret}</code>
              </p>
              <p className="text-[11px] text-slate-400">
                Recovery codes (save once): {recoveryCodes.join(" • ")}
              </p>
              <div className="flex gap-2">
                <input
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="6-digit code"
                  maxLength={6}
                  className="w-32 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-white"
                  required
                />
                <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-1 font-medium text-white">
                  Verify & Activate
                </button>
              </div>
            </form>
          )}

          <div className="border-t border-slate-800 pt-3">
            <h3 className="mb-2 text-xs font-semibold text-slate-300">Active Sessions ({sessions.length})</h3>
            <div className="max-h-36 space-y-1.5 overflow-auto">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-lg bg-slate-950 px-2.5 py-1.5 text-[11px]">
                  <span className="truncate text-slate-300">
                    {s.ip_address || "unknown IP"} — {new Date(s.last_seen_at).toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/v1/security/sessions?sessionId=${encodeURIComponent(s.id)}`, { method: "DELETE" });
                      loadAll();
                    }}
                    className="text-rose-400 hover:underline"
                  >
                    Revoke
                  </button>
                </div>
              ))}
              {sessions.length === 0 && <p className="text-xs text-slate-500">No tracked sessions yet.</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Custom Roles & Audit Export */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">Custom Roles ({roles.length})</h2>
          </div>
          <form onSubmit={handleCreateRole} className="space-y-2">
            <div className="flex gap-2">
              <input
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                placeholder="Role name (e.g. Release Lead)"
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                required
              />
              <select
                value={newRoleBase}
                onChange={(e) => setNewRoleBase(e.target.value as "manager" | "employee")}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
              >
                <option value="employee">Base: Employee</option>
                <option value="manager">Base: Manager</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_PERMISSIONS.map((perm) => (
                <label key={perm} className="flex items-center gap-1 rounded bg-slate-950 px-2 py-1 text-[11px] text-slate-300">
                  <input
                    type="checkbox"
                    checked={selectedPerms.includes(perm)}
                    onChange={(e) =>
                      setSelectedPerms((prev) =>
                        e.target.checked ? [...prev, perm] : prev.filter((p) => p !== perm)
                      )
                    }
                  />
                  {perm}
                </label>
              ))}
            </div>
            <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">
              Create Role
            </button>
          </form>

          <div className="space-y-1.5">
            {roles.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg bg-slate-950 px-3 py-2 text-xs">
                <div>
                  <span className="font-semibold text-white">{r.name}</span>{" "}
                  <span className="text-slate-400">({r.baseRole})</span>
                  <p className="text-[11px] text-slate-500">{r.permissions.join(", ")}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/v1/security/roles?roleId=${encodeURIComponent(r.id)}`, { method: "DELETE" });
                    loadAll();
                  }}
                  className="text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Security Audit Log ({auditRows.length})</h2>
            <button
              type="button"
              onClick={handleExportAuditCsv}
              className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
          <input
            value={auditActionFilter}
            onChange={(e) => setAuditActionFilter(e.target.value)}
            placeholder="Filter by action (optional, e.g. mfa.enabled)"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
          />
          <div className="max-h-56 space-y-1.5 overflow-auto text-xs">
            {auditRows.map((a) => (
              <div key={a.id} className="rounded-lg bg-slate-950 px-3 py-2">
                <p className="font-medium text-indigo-300">{a.action}</p>
                <p className="text-[11px] text-slate-400">
                  {a.entity} • {new Date(a.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
