"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Download,
  FilePlus2,
  FileText,
  History,
  MessageSquare,
  PenTool,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";

interface DocSpace {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  isPrivate: boolean;
}

interface DocPage {
  id: string;
  spaceId: string;
  parentPageId?: string | null;
  title: string;
  slug: string;
  contentHtml: string;
  contentMarkdown: string;
  linkedTaskIds: string[];
  updatedAt: string;
}

interface DocVersion {
  id: string;
  pageId: string;
  versionNumber: number;
  title: string;
  contentMarkdown: string;
  createdAt: string;
}

interface DocComment {
  id: string;
  page_id: string;
  anchor_text?: string | null;
  body: string;
  created_at: string;
}

interface WhiteboardNode {
  id: string;
  x: number;
  y: number;
  label: string;
  color: string;
}

interface WhiteboardItem {
  id: string;
  space_id?: string | null;
  title: string;
  canvas_json?: { nodes?: WhiteboardNode[] };
  updated_at: string;
}

export function DocsWorkspace({ role }: { role: "admin" | "manager" | "employee" }) {
  const [spaces, setSpaces] = useState<DocSpace[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>("");
  const [pages, setPages] = useState<DocPage[]>([]);
  const [selectedPageId, setSelectedPageId] = useState<string>("");
  const [versions, setVersions] = useState<DocVersion[]>([]);
  const [comments, setComments] = useState<DocComment[]>([]);
  const [whiteboards, setWhiteboards] = useState<WhiteboardItem[]>([]);
  const [activeTab, setActiveTab] = useState<"editor" | "versions" | "whiteboard">("editor");

  const [flagDisabledMsg, setFlagDisabledMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create Space form
  const [newSpaceKey, setNewSpaceKey] = useState("");
  const [newSpaceName, setNewSpaceName] = useState("");

  // Create Page form
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageParentId, setNewPageParentId] = useState<string>("");

  // Active Page Editor state
  const [editTitle, setEditTitle] = useState("");
  const [editMarkdown, setEditMarkdown] = useState("");
  const [editHtml, setEditHtml] = useState("");
  const [editLinkedTasks, setEditLinkedTasks] = useState("");

  // Comment state
  const [commentAnchor, setCommentAnchor] = useState("");
  const [commentBody, setCommentBody] = useState("");

  // Whiteboard state
  const [wbTitle, setWbTitle] = useState("Architecture Canvas");
  const [wbNodes, setWbNodes] = useState<WhiteboardNode[]>([
    { id: "n1", x: 80, y: 70, label: "System Context", color: "#3b82f6" },
    { id: "n2", x: 280, y: 150, label: "API Gateway", color: "#10b981" },
  ]);
  const [selectedWbId, setSelectedWbId] = useState<string | undefined>(undefined);
  const [newNodeLabel, setNewNodeLabel] = useState("");
  const svgRef = useRef<SVGSVGElement | null>(null);

  const selectedPage = useMemo(
    () => pages.find((p) => p.id === selectedPageId) ?? null,
    [pages, selectedPageId]
  );

  const loadSpaces = useCallback(async () => {
    setErrorMsg(null);
    const res = await fetch("/api/v1/docs/spaces", { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) {
      if (res.status === 403 || String(json?.error || "").toLowerCase().includes("flag")) {
        setFlagDisabledMsg(json?.error || "Docs & Wiki feature flag (docs_wiki) is disabled for this organization.");
      } else {
        setErrorMsg(json?.error || "Failed to load doc spaces.");
      }
      return;
    }
    setFlagDisabledMsg(null);
    const list: DocSpace[] = json.data ?? [];
    setSpaces(list);
    if (list.length > 0 && !selectedSpaceId) {
      setSelectedSpaceId(list[0].id);
    }
  }, [selectedSpaceId]);

  const loadPages = useCallback(async (spaceId: string) => {
    if (!spaceId) {
      setPages([]);
      return;
    }
    const res = await fetch(`/api/v1/docs/pages?spaceId=${encodeURIComponent(spaceId)}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to load pages.");
      return;
    }
    const list: DocPage[] = json.data ?? [];
    setPages(list);
    if (list.length > 0) {
      setSelectedPageId((prev) => (list.some((p) => p.id === prev) ? prev : list[0].id));
    } else {
      setSelectedPageId("");
    }
  }, []);

  const loadPageDetails = useCallback(async (pageId: string) => {
    if (!pageId) {
      setVersions([]);
      setComments([]);
      return;
    }
    const [verRes, comRes] = await Promise.all([
      fetch(`/api/v1/docs/pages?versionsPageId=${encodeURIComponent(pageId)}`, { cache: "no-store" }),
      fetch(`/api/v1/docs/comments?pageId=${encodeURIComponent(pageId)}`, { cache: "no-store" }),
    ]);
    if (verRes.ok) {
      const vj = await verRes.json();
      setVersions(vj.data ?? []);
    }
    if (comRes.ok) {
      const cj = await comRes.json();
      setComments(cj.data ?? []);
    }
  }, []);

  const loadWhiteboards = useCallback(async (spaceId?: string) => {
    const q = spaceId ? `?spaceId=${encodeURIComponent(spaceId)}` : "";
    const res = await fetch(`/api/v1/docs/whiteboards${q}`, { cache: "no-store" });
    if (!res.ok) return;
    const json = await res.json();
    const list: WhiteboardItem[] = json.data ?? [];
    setWhiteboards(list);
    if (list.length > 0) {
      setSelectedWbId(list[0].id);
      setWbTitle(list[0].title);
      setWbNodes(list[0].canvas_json?.nodes ?? []);
    }
  }, []);

  useEffect(() => {
    loadSpaces();
  }, [loadSpaces]);

  useEffect(() => {
    if (selectedSpaceId) {
      loadPages(selectedSpaceId);
      loadWhiteboards(selectedSpaceId);
    }
  }, [selectedSpaceId, loadPages, loadWhiteboards]);

  useEffect(() => {
    if (selectedPage) {
      setEditTitle(selectedPage.title);
      setEditMarkdown(selectedPage.contentMarkdown || "");
      setEditHtml(selectedPage.contentHtml || "");
      setEditLinkedTasks((selectedPage.linkedTaskIds || []).join(", "));
      loadPageDetails(selectedPage.id);
    }
  }, [selectedPage, loadPageDetails]);

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await fetch("/api/v1/docs/spaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: newSpaceKey.trim().toUpperCase(),
        name: newSpaceName.trim(),
        isPrivate: false,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to create space.");
      return;
    }
    setNewSpaceKey("");
    setNewSpaceName("");
    setStatusMsg("Space created.");
    await loadSpaces();
    if (json.data?.id) setSelectedSpaceId(json.data.id);
  };

  const handleCreatePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpaceId) return;
    setErrorMsg(null);
    const res = await fetch("/api/v1/docs/pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        spaceId: selectedSpaceId,
        parentPageId: newPageParentId || null,
        title: newPageTitle.trim(),
        contentMarkdown: `# ${newPageTitle.trim()}\n\nStart writing documentation...`,
        contentHtml: `<h1>${newPageTitle.trim()}</h1><p>Start writing documentation...</p>`,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to create page.");
      return;
    }
    setNewPageTitle("");
    setNewPageParentId("");
    setStatusMsg("Page created.");
    await loadPages(selectedSpaceId);
    if (json.data?.id) setSelectedPageId(json.data.id);
  };

  const handleSavePage = async () => {
    if (!selectedPage) return;
    setErrorMsg(null);
    setStatusMsg(null);
    const linkedTaskIds = editLinkedTasks
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch("/api/v1/docs/pages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update",
        pageId: selectedPage.id,
        title: editTitle,
        contentMarkdown: editMarkdown,
        contentHtml: editHtml || `<p>${editMarkdown}</p>`,
        linkedTaskIds,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to save page.");
      return;
    }
    setStatusMsg("Page saved & new version recorded.");
    await loadPages(selectedSpaceId);
    await loadPageDetails(selectedPage.id);
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!selectedPage) return;
    const res = await fetch("/api/v1/docs/pages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "restore",
        pageId: selectedPage.id,
        versionId,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to restore version.");
      return;
    }
    setStatusMsg("Version restored.");
    setActiveTab("editor");
    await loadPages(selectedSpaceId);
    await loadPageDetails(selectedPage.id);
  };

  const handleExportMarkdown = async () => {
    if (!selectedPage) return;
    const res = await fetch(`/api/v1/docs/pages?exportPageId=${encodeURIComponent(selectedPage.id)}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to export Markdown.");
      return;
    }
    const blob = new Blob([json.data.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = json.data.filename || `${selectedPage.slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeletePage = async (pageId: string) => {
    const res = await fetch(`/api/v1/docs/pages?pageId=${encodeURIComponent(pageId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const json = await res.json();
      setErrorMsg(json?.error || "Failed to delete page.");
      return;
    }
    setStatusMsg("Page deleted.");
    await loadPages(selectedSpaceId);
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPage || !commentBody.trim()) return;
    const res = await fetch("/api/v1/docs/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pageId: selectedPage.id,
        anchorText: commentAnchor.trim() || null,
        body: commentBody.trim(),
      }),
    });
    if (!res.ok) {
      const json = await res.json();
      setErrorMsg(json?.error || "Failed to post comment.");
      return;
    }
    setCommentAnchor("");
    setCommentBody("");
    await loadPageDetails(selectedPage.id);
  };

  const handleSaveWhiteboard = async () => {
    const res = await fetch("/api/v1/docs/whiteboards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: selectedWbId,
        spaceId: selectedSpaceId || null,
        title: wbTitle.trim() || "Untitled Whiteboard",
        canvasJson: { nodes: wbNodes },
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to save whiteboard.");
      return;
    }
    setStatusMsg("Whiteboard saved.");
    if (json.data?.id) setSelectedWbId(json.data.id);
    await loadWhiteboards(selectedSpaceId);
  };

  const handleAddNode = () => {
    if (!newNodeLabel.trim()) return;
    setWbNodes((prev) => [
      ...prev,
      {
        id: `n-${Date.now()}`,
        x: 60 + ((prev.length * 45) % 420),
        y: 60 + ((prev.length * 35) % 220),
        label: newNodeLabel.trim(),
        color: "#6366f1",
      },
    ]);
    setNewNodeLabel("");
  };

  if (flagDisabledMsg) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-amber-200">
        <div className="flex items-center gap-3">
          <BookOpen className="h-6 w-6 text-amber-400" />
          <h1 className="text-lg font-semibold">Docs & Wiki Module Disabled</h1>
        </div>
        <p className="mt-2 text-sm text-amber-100/80">{flagDisabledMsg}</p>
        <p className="mt-1 text-xs text-amber-200/70">
          Enable <code className="rounded bg-black/30 px-1.5 py-0.5">docs_wiki</code> (and optionally{" "}
          <code className="rounded bg-black/30 px-1.5 py-0.5">whiteboard_canvas</code>) in organization feature flags to activate Confluence-style spaces and pages.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex items-center gap-3">
          <FileText className="h-6 w-6 text-indigo-400" />
          <div>
            <h1 className="text-xl font-bold text-white">Docs & Wiki</h1>
            <p className="text-xs text-slate-400">
              Spaces, nested pages, sanitized rich-text, version history, inline comments & whiteboards ({role})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("editor")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              activeTab === "editor" ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-300"
            }`}
          >
            Editor
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("versions")}
            className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium ${
              activeTab === "versions" ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-300"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Versions ({versions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("whiteboard")}
            className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium ${
              activeTab === "whiteboard" ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-300"
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Whiteboard ({whiteboards.length})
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
        {/* Left Sidebar: Spaces & Page Tree */}
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-3">
          <div>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Spaces</h2>
            <select
              value={selectedSpaceId}
              onChange={(e) => setSelectedSpaceId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {spaces.length === 0 && <option value="">No spaces yet</option>}
              {spaces.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  [{sp.key}] {sp.name}
                </option>
              ))}
            </select>

            {(role === "admin" || role === "manager") && (
              <form onSubmit={handleCreateSpace} className="mt-2 flex gap-1.5">
                <input
                  value={newSpaceKey}
                  onChange={(e) => setNewSpaceKey(e.target.value)}
                  placeholder="KEY"
                  maxLength={10}
                  className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs uppercase text-white"
                  required
                />
                <input
                  value={newSpaceName}
                  onChange={(e) => setNewSpaceName(e.target.value)}
                  placeholder="New space name"
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  required
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-2 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </form>
            )}
          </div>

          <div className="border-t border-slate-800 pt-3">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Pages</h2>
            <form onSubmit={handleCreatePage} className="mb-3 space-y-1.5">
              <input
                value={newPageTitle}
                onChange={(e) => setNewPageTitle(e.target.value)}
                placeholder="New page title"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                required
              />
              <div className="flex gap-1.5">
                <select
                  value={newPageParentId}
                  onChange={(e) => setNewPageParentId(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-300"
                >
                  <option value="">Root page</option>
                  {pages.map((p) => (
                    <option key={p.id} value={p.id}>
                      Child of: {p.title}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!selectedSpaceId}
                  className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white disabled:opacity-40"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </form>

            <div className="space-y-1">
              {pages.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                    p.id === selectedPageId
                      ? "bg-indigo-600/20 text-indigo-300"
                      : "text-slate-300 hover:bg-slate-800/70"
                  } ${p.parentPageId ? "ml-4 border-l border-slate-700" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPageId(p.id)}
                    className="flex-1 truncate text-left font-medium"
                  >
                    {p.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePage(p.id)}
                    className="ml-2 text-slate-500 hover:text-rose-400"
                    title="Soft-delete page"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {pages.length === 0 && <p className="text-xs text-slate-500">No pages in this space.</p>}
            </div>
          </div>
        </div>

        {/* Center: Editor / Versions / Whiteboard */}
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-6">
          {activeTab === "editor" && (
            <>
              {selectedPage ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base font-semibold text-white"
                    />
                    <button
                      type="button"
                      onClick={handleSavePage}
                      className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={handleExportMarkdown}
                      className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export .md
                    </button>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Linked Task IDs (comma-separated UUIDs)
                    </label>
                    <input
                      value={editLinkedTasks}
                      onChange={(e) => setEditLinkedTasks(e.target.value)}
                      placeholder="task-uuid-1, task-uuid-2"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-400">Markdown Content</label>
                    <textarea
                      rows={10}
                      value={editMarkdown}
                      onChange={(e) => {
                        setEditMarkdown(e.target.value);
                        setEditHtml(`<p>${e.target.value.replace(/\n/g, "<br/>")}</p>`);
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Rich HTML Source (sanitized server-side via sanitize-html)
                    </label>
                    <textarea
                      rows={4}
                      value={editHtml}
                      onChange={(e) => setEditHtml(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-xs text-slate-300"
                    />
                  </div>
                </div>
              ) : (
                <div className="py-16 text-center text-sm text-slate-400">
                  Select or create a documentation page to start editing.
                </div>
              )}
            </>
          )}

          {activeTab === "versions" && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-white">Version History</h2>
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-start justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-indigo-300">
                      v{v.versionNumber} — {v.title}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">{new Date(v.createdAt).toLocaleString()}</p>
                    <pre className="mt-2 max-h-24 overflow-auto text-[11px] text-slate-300">
                      {v.contentMarkdown}
                    </pre>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRestoreVersion(v.id)}
                    className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-indigo-600"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Restore
                  </button>
                </div>
              ))}
              {versions.length === 0 && <p className="text-xs text-slate-500">No saved versions yet.</p>}
            </div>
          )}

          {activeTab === "whiteboard" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={wbTitle}
                  onChange={(e) => setWbTitle(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
                />
                <input
                  value={newNodeLabel}
                  onChange={(e) => setNewNodeLabel(e.target.value)}
                  placeholder="Node label..."
                  className="w-36 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleAddNode}
                  className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                >
                  + Node
                </button>
                <button
                  type="button"
                  onClick={handleSaveWhiteboard}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Save Canvas
                </button>
              </div>
              <svg
                ref={svgRef}
                viewBox="0 0 600 320"
                className="h-72 w-full rounded-xl border border-slate-700 bg-slate-950"
              >
                {wbNodes.map((node, idx) => (
                  <g key={node.id}>
                    {idx > 0 && (
                      <line
                        x1={wbNodes[idx - 1].x + 65}
                        y1={wbNodes[idx - 1].y + 20}
                        x2={node.x + 65}
                        y2={node.y + 20}
                        stroke="#475569"
                        strokeWidth={2}
                      />
                    )}
                    <rect
                      x={node.x}
                      y={node.y}
                      width={130}
                      height={40}
                      rx={8}
                      fill={node.color}
                      fillOpacity={0.25}
                      stroke={node.color}
                      strokeWidth={1.5}
                    />
                    <text
                      x={node.x + 65}
                      y={node.y + 24}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize={12}
                    >
                      {node.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          )}
        </div>

        {/* Right Sidebar: Inline Comments */}
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-indigo-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Inline Comments ({comments.length})
            </h2>
          </div>

          <form onSubmit={handleAddComment} className="space-y-2">
            <input
              value={commentAnchor}
              onChange={(e) => setCommentAnchor(e.target.value)}
              placeholder="Highlighted quote (optional)"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
            />
            <textarea
              rows={2}
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder="Add inline review comment..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white"
              required
            />
            <button
              type="submit"
              disabled={!selectedPage}
              className="w-full rounded-lg bg-indigo-600 py-1.5 text-xs font-medium text-white disabled:opacity-40"
            >
              Post Comment
            </button>
          </form>

          <div className="space-y-2 pt-2">
            {comments.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-xs">
                {c.anchor_text && (
                  <p className="mb-1 border-l-2 border-indigo-500 pl-2 italic text-indigo-300">
                    “{c.anchor_text}”
                  </p>
                )}
                <p className="text-slate-200">{c.body}</p>
                <p className="mt-1 text-[10px] text-slate-500">{new Date(c.created_at).toLocaleString()}</p>
              </div>
            ))}
            {comments.length === 0 && <p className="text-xs text-slate-500">No comments yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
