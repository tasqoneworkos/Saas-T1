"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  FolderKanban,
  Globe,
  Layers,
  LifeBuoy,
  Lock,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  Video,
  Zap,
} from "lucide-react";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

type PreviewTab = "projects" | "chat" | "ai" | "security";

const PARITY_PILLARS = [
  {
    phase: "Phase 1",
    title: "Work Management v2",
    desc: "Project spaces with custom issue keys (TQ-101), Epic → Story → Subtask hierarchy, Sprints, Board/List/Calendar/Timeline views, custom workflows, and safe arithmetic formulas.",
    icon: FolderKanban,
    color: "text-indigo-600 bg-indigo-50 border-indigo-200",
  },
  {
    phase: "Phase 2",
    title: "Global Search & TQL",
    desc: "PostgreSQL tsvector + GIN full-text search, Cmd/Ctrl+K Command Palette, AST-validated TQL queries (AND/OR/NOT, me()), saved filters, and email digest subscriptions.",
    icon: Search,
    color: "text-sky-600 bg-sky-50 border-sky-200",
  },
  {
    phase: "Phase 3",
    title: "Analytics & Flow KPIs",
    desc: "Burndown, Burnup, Velocity, Cumulative Flow, Lead/Cycle time, WIP aging, Custom Report Builder, formula-safe CSV exports, and scheduled executive digests.",
    icon: BarChart3,
    color: "text-emerald-600 bg-emerald-50 border-emerald-200",
  },
  {
    phase: "Phase 4",
    title: "Automation, API & Webhooks",
    desc: "Loop-guarded Trigger-Condition-Action rules, OpenAPI v1, SHA-256 scoped API keys, HMAC-signed outgoing webhooks with SSRF IP/DNS guards, and AES-256-GCM integration vault.",
    icon: Zap,
    color: "text-amber-600 bg-amber-50 border-amber-200",
  },
  {
    phase: "Phase 5",
    title: "Team Chat & Guest Access",
    desc: "Public/Private/Project channels, DMs, threads, @mentions, reactions, pins, scheduled messages, moderation, and time-limited channel-scoped Guest collaborators.",
    icon: MessageSquare,
    color: "text-violet-600 bg-violet-50 border-violet-200",
  },
  {
    phase: "Phase 6",
    title: "Docs, Wiki & Whiteboards",
    desc: "Knowledge spaces, nested page trees, server-side HTML sanitization, immutable version history with one-click restore, inline review comments, Markdown export, and SVG whiteboards.",
    icon: FileText,
    color: "text-teal-600 bg-teal-50 border-teal-200",
  },
  {
    phase: "Phase 7",
    title: "Ephemeral Huddles & Clips",
    desc: "Peer-to-peer WebRTC huddles with zero server recording/AI, plus magic-byte validated voice/video clips in Cloudflare R2 with 60s signed playback and 3-layer auto-deletion.",
    icon: Video,
    color: "text-rose-600 bg-rose-50 border-rose-200",
  },
  {
    phase: "Phase 8",
    title: "Enterprise Security & MFA",
    desc: "RFC 6238 TOTP MFA with recovery codes, fail-closed IPv4 CIDR allowlists, custom role permission matrices, active session revocation, and SOC 2 / ISO 27001 controls mapping.",
    icon: ShieldCheck,
    color: "text-slate-700 bg-slate-100 border-slate-300",
  },
  {
    phase: "Phase 9",
    title: "AI Parity & Hybrid Search",
    desc: "pgvector content embeddings, Workspace Q&A with [source:id] citations, sprint/standup/channel summaries, NL-to-TQL, Message-to-Task, and hard exclusion of ephemeral media.",
    icon: Bot,
    color: "text-fuchsia-600 bg-fuchsia-50 border-fuchsia-200",
  },
  {
    phase: "Phase 10",
    title: "Service Desk, Mobile & i18n",
    desc: "Support queues, SLA breach timers, RLS-hidden internal agent notes, quiet-hours notification preferences, Capacitor Android/iOS config, and English + Hindi localization.",
    icon: LifeBuoy,
    color: "text-cyan-600 bg-cyan-50 border-cyan-200",
  },
];

const FAQS = [
  {
    q: "How does TASQ-ONE enforce multi-tenant isolation across all 10 parity modules?",
    a: "Every tenant table enforces org_id NOT NULL with PostgreSQL Row-Level Security (RLS) policies, fail-closed requireRole guards, Zod .strict() validation, and Cache-Control: private, no-store headers.",
  },
  {
    q: "Are new modules enabled automatically for existing organizations?",
    a: "No. Every Phase 1–10 capability ships behind a per-organization database feature flag (org_feature_flags, default OFF) so workspace admins can enable modules intentionally.",
  },
  {
    q: "Are Ephemeral Huddles and Clips ever recorded or indexed by AI?",
    a: "Never. Live huddles run P2P via WebRTC with metadata-only session logs. Ephemeral clips have zero transcript/embedding columns and are permanently deleted from R2 after final playback or TTL expiry.",
  },
  {
    q: "Can external guests access internal docs, AI, or internal service desk notes?",
    a: "No. Guests are confined by middleware (/guest/*), domain checks, and Postgres RLS strictly to their invited chat channels and public service request replies.",
  },
];

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("projects");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-500/20">
      <MarketingNav />

      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-indigo-50/30 to-slate-50 pt-16 pb-16 sm:pt-24 sm:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700 shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              <span>TASQ-ONE v3.0 • Complete Slack & Atlassian Parity Work OS</span>
            </div>

            <h1 className="mt-6 text-4xl font-black tracking-tight text-slate-950 sm:text-6xl">
              Tasks, Chat, Docs, Huddles, AI &{" "}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-600 bg-clip-text text-transparent">
                Service Desk in One OS
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Replace fragmented Jira boards, Confluence wikis, Slack channels, and support portals
              with a single multi-tenant Next.js 15 + PostgreSQL RLS workspace engineered for speed,
              cryptographic tenant isolation, and zero bloat.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-700 active:scale-[0.98] sm:w-auto"
              >
                <span>Start Free Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-7 py-3.5 text-sm font-bold text-slate-800 shadow-xs transition hover:bg-slate-50 active:scale-[0.98] sm:w-auto"
              >
                <span>Sign In to Portal</span>
              </Link>
              <Link
                href="/features"
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl px-5 py-3.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 sm:w-auto"
              >
                <span>Explore All Features</span>
              </Link>
            </div>

            {/* Key Metrics Strip */}
            <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Parity Phases", value: "Phases 0–10", sub: "Flag-Gated Rollout" },
                { label: "Tenant Isolation", value: "100% RLS", sub: "org_id Kernel Policies" },
                { label: "Ephemeral Media", value: "Zero AI", sub: "3-Layer Auto-Delete" },
                { label: "Localization", value: "EN + HI", sub: "PWA + Capacitor" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-xs"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-lg font-black text-slate-900">{stat.value}</p>
                  <p className="text-xs text-slate-500">{stat.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. INTERACTIVE WORKSPACE PREVIEW */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              Explore the Unified v3.0 Workspace
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Switch between live architectural previews across Projects, Chat & Huddles, AI Copilot, and Enterprise Security.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-2">
            {(
              [
                ["projects", "Projects & TQL", FolderKanban],
                ["chat", "Chat & Huddles", MessageSquare],
                ["ai", "Docs & AI Copilot", Bot],
                ["security", "Security & SLA Desk", Lock],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                  activeTab === id
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-3xl border border-slate-200 bg-slate-950 p-6 text-slate-100 shadow-2xl sm:p-8">
            {activeTab === "projects" && (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-300">
                    <Layers className="h-3.5 w-3.5" /> Issue Hierarchy & Sprints
                  </span>
                  <h3 className="text-xl font-bold text-white">
                    Structured Delivery with Custom Workflows
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-400">
                    Track Epics, Stories, Bugs, and Subtasks with issue keys (`TQ-104`), sprint carry-over, work logs, safe arithmetic custom formulas, and DFS blocking-cycle validation.
                  </p>
                  <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 font-mono text-xs text-emerald-300">
                    <Terminal className="mr-1.5 inline h-3.5 w-3.5 text-indigo-400" />
                    TQL: priority = &quot;high&quot; AND assignee = me() AND due &lt; -0d
                  </div>
                </div>
                <div className="space-y-2.5">
                  {[
                    { key: "TQ-101", title: "Enable pgvector hybrid search", status: "In Progress", pts: "5 pts" },
                    { key: "TQ-102", title: "Enforce TOTP MFA for Admin orgs", status: "Done", pts: "3 pts" },
                    { key: "TQ-103", title: "Configure R2 ephemeral 24h TTL", status: "Review", pts: "2 pts" },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-indigo-400">{item.key}</span>{" "}
                        <span className="font-medium text-white">{item.title}</span>
                      </div>
                      <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300">
                        {item.status} • {item.pts}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "chat" && (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-300">
                    <Video className="h-3.5 w-3.5" /> Real-Time Channels & Ephemeral Huddles
                  </span>
                  <h3 className="text-xl font-bold text-white">
                    Async Channels + Zero-Recording Live Huddles
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-400">
                    Collaborate in threaded channels, invite time-limited Guests scoped strictly by RLS, hop into P2P WebRTC huddles, or drop voice clips that auto-delete after playback.
                  </p>
                </div>
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                    <p className="font-semibold text-indigo-300">#eng-release-v3</p>
                    <p className="mt-1 text-slate-300">
                      @sprint-lead Deployed Phase 10 Service Desk & Quiet Hours.
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-200">
                    Live P2P Huddle Active • Zero Server Recording • Consent Verified
                  </div>
                </div>
              </div>
            )}

            {activeTab === "ai" && (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-fuchsia-500/20 px-3 py-1 text-xs font-semibold text-fuchsia-300">
                    <Bot className="h-3.5 w-3.5" /> Cited Workspace Q&A & Sanitized Wiki
                  </span>
                  <h3 className="text-xl font-bold text-white">
                    Grounded Answers with Hard Ephemeral Exclusion
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-400">
                    Query tasks, sanitized wiki docs, and channels via pgvector hybrid search with inline citations (`[doc:id]`) and prompt-injection XML boundaries. Ephemeral media is architecturally excluded.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs">
                  <p className="font-semibold text-fuchsia-300">Q: What is our webhook retry policy?</p>
                  <p className="mt-2 text-slate-300">
                    A: Outgoing webhooks sign payloads with HMAC-SHA256, block private/metadata IPs via SsrfGuard, and support DLQ replay [doc:runbook-webhooks].
                  </p>
                </div>
              </div>
            )}

            {activeTab === "security" && (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" /> Enterprise Governance & Service Desk
                  </span>
                  <h3 className="text-xl font-bold text-white">
                    TOTP MFA, CIDR Allowlists & SLA-Backed Support
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-400">
                    Enforce RFC 6238 TOTP MFA, restrict workspace access by IPv4 CIDR, manage custom permission matrices, export formula-safe audit CSVs, and triage support tickets with SLA timers.
                  </p>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5">
                    <span className="text-slate-300">TOTP MFA + Recovery Codes</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5">
                    <span className="text-slate-300">Service Desk Internal Notes RLS</span>
                    <Clock className="h-4 w-4 text-amber-400" />
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5">
                    <span className="text-slate-300">English + Hindi i18n (i18n_hi)</span>
                    <Globe className="h-4 w-4 text-sky-400" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. COMPLETE 10-PHASE CAPABILITIES GRID */}
      <section className="border-y border-slate-200/80 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              Every Capability Across Phases 1–10
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Built with Domain-Driven Separation, strict Zod validation, and per-org feature flags.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PARITY_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.phase}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 transition hover:border-indigo-300 hover:bg-white hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${item.color}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                      {item.phase}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. FAQ ACCORDION */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Architecture & Security FAQ
          </h2>
          <div className="mt-8 space-y-3">
            {FAQS.map((faq, idx) => (
              <div
                key={faq.q}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left text-xs font-bold text-slate-900 transition hover:text-indigo-600 sm:text-sm"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                      openFaq === idx ? "rotate-180 text-indigo-600" : ""
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="border-t border-slate-100 px-4 pb-4 pt-3 text-xs leading-relaxed text-slate-600">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. BOTTOM CALL TO ACTION */}
      <section className="pb-16 sm:pb-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="space-y-5 rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 p-8 text-center text-white shadow-2xl sm:p-14">
            <h2 className="text-2xl font-black tracking-tight sm:text-4xl">
              Bring Complete Clarity to Your Team Today
            </h2>
            <p className="mx-auto max-w-xl text-xs leading-relaxed text-indigo-200 sm:text-sm">
              Launch TASQ-ONE v3.0 with multi-tenant RLS, Slack-grade collaboration, Atlassian-grade work tracking, and zero bloat.
            </p>
            <div className="flex flex-col items-center justify-center gap-3.5 pt-2 sm:flex-row">
              <Link
                href="/signup"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-7 py-3.5 text-xs font-extrabold text-indigo-950 shadow-lg transition hover:bg-slate-100 active:scale-95 sm:w-auto sm:text-sm"
              >
                <span>Create Workspace (₹0 Free)</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="w-full rounded-2xl border border-indigo-400/40 bg-indigo-900/60 px-6 py-3.5 text-xs font-bold text-white transition hover:bg-indigo-900/90 active:scale-95 sm:w-auto sm:text-sm"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
