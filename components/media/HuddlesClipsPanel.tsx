"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Mic, PhoneCall, PhoneOff, Play, ShieldAlert, Video } from "lucide-react";
import { FeatureDisabledCard } from "@/components/ui/FeatureDisabledCard";
import { fetchWithSession } from "@/lib/http/authFetch";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface ChannelOption {
  id: string;
  name: string;
}

interface HuddleItem {
  id: string;
  channelId: string | null;
  startedBy: string;
  startedAt: string;
}

interface ClipItem {
  id: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  deletePolicy: string;
  expiresAt: string;
}

export function HuddlesClipsPanel({ role }: { role: "admin" | "manager" | "employee" }) {
  const [huddles, setHuddles] = useState<HuddleItem[]>([]);
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [flagMsg, setFlagMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);

  const [activeHuddleId, setActiveHuddleId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [targetChannelId, setTargetChannelId] = useState("");
  const [channels, setChannels] = useState<ChannelOption[]>([]);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [playbackToken, setPlaybackToken] = useState<string | null>(null);
  const [playingClipId, setPlayingClipId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordStartedAtRef = useRef<number>(0);

  const loadData = useCallback(async () => {
    setErrorMsg(null);
    const [hRes, cRes, chRes] = await Promise.all([
      fetchWithSession("/api/v1/media/huddles", { cache: "no-store" }),
      fetchWithSession("/api/v1/media/clips", { cache: "no-store" }),
      fetchWithSession("/api/v1/chat/channels", { cache: "no-store" }).catch(() => null),
    ]);

    if (hRes.status === 403 && cRes.status === 403) {
      const hJson = await hRes.json().catch(() => ({}));
      setFlagMsg(
        hJson?.error ||
          "Ephemeral Huddles & Clips flags (ephemeral_huddles, ephemeral_clips) are disabled for this organization."
      );
      return;
    }

    setFlagMsg(null);
    if (hRes.ok) {
      const hj = await hRes.json();
      setHuddles(hj.data ?? []);
    }
    if (cRes.ok) {
      const cj = await cRes.json();
      setClips(cj.data ?? []);
    }
    if (chRes && chRes.ok) {
      const chJson = await chRes.json().catch(() => null);
      const list: ChannelOption[] = (chJson?.data ?? []).map((c: any) => ({
        id: c.id,
        name: c.name || "Channel",
      }));
      setChannels(list);
      if (list.length > 0) {
        setTargetChannelId((prev) => prev || list[0].id);
      }
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStartHuddle = async () => {
    if (!consentChecked) {
      setErrorMsg("Please acknowledge the ephemeral privacy & consent notice before starting a huddle.");
      return;
    }
    const trimmedChannel = targetChannelId.trim();
    if (trimmedChannel && !UUID_REGEX.test(trimmedChannel)) {
      setErrorMsg("Please select a channel from the list or leave the Channel field blank.");
      return;
    }
    setErrorMsg(null);
    const res = await fetchWithSession("/api/v1/media/huddles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channelId: trimmedChannel || null }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Failed to start huddle.");
      return;
    }
    setActiveHuddleId(json.data.id);
    setStatusMsg("Live P2P huddle started (zero server recording).");
    await loadData();
  };

  const handleHuddleAction = async (huddleId: string, action: "join" | "leave" | "end") => {
    const res = await fetchWithSession("/api/v1/media/huddles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ huddleId, action }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || `Failed to ${action} huddle.`);
      return;
    }
    if (action === "join") setActiveHuddleId(huddleId);
    if (action === "leave" || action === "end") setActiveHuddleId(null);
    setStatusMsg(`Huddle ${action}ed.`);
    await loadData();
  };

  const handleStartRecording = async () => {
    if (!consentChecked) {
      setErrorMsg("Acknowledge the ephemeral media notice before recording.");
      return;
    }
    const trimmedChannel = targetChannelId.trim();
    if (!trimmedChannel || !UUID_REGEX.test(trimmedChannel)) {
      setErrorMsg(
        channels.length > 0
          ? "Please select a channel before recording a voice clip."
          : "Create a Team Chat channel first (or enter a valid Channel ID) to send a voice clip."
      );
      return;
    }
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunksRef.current = [];
      recordStartedAtRef.current = Date.now();
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recordStartedAtRef.current) / 1000)
        );
        const res = await fetchWithSession("/api/v1/media/clips", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channelId: trimmedChannel,
            mimeType: "audio/webm",
            sizeBytes: Math.max(1, blob.size),
            durationSec,
            deletePolicy: "all_played_or_ttl",
            ttlHours: 24,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setErrorMsg(json?.error || "Failed to initialize clip upload.");
          return;
        }
        if (json.data?.uploadUrl) {
          await fetch(json.data.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": "audio/webm" },
            body: blob,
          });
        }
        setStatusMsg("Ephemeral clip uploaded. It will auto-delete after all recipients play or TTL expires.");
        await loadData();
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorMsg("Microphone permission denied or unavailable in this browser.");
    }
  };

  const handleStopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const handlePlayClip = async (clipId: string) => {
    setErrorMsg(null);
    const res = await fetch(`/api/v1/media/clips?playClipId=${encodeURIComponent(clipId)}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error || "Clip expired or unavailable.");
      await loadData();
      return;
    }
    setPlayingClipId(clipId);
    setPlaybackUrl(json.data.playbackUrl);
    setPlaybackToken(json.data.playbackToken);
  };

  const handlePlaybackEnded = async () => {
    if (!playingClipId || !playbackToken) return;
    await fetch("/api/v1/media/clips", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clipId: playingClipId, playbackToken }),
    });
    setPlaybackUrl(null);
    setPlaybackToken(null);
    setPlayingClipId(null);
    setStatusMsg("Playback completed; auto-delete rules evaluated.");
    await loadData();
  };

  if (flagMsg) {
    return (
      <FeatureDisabledCard
        title="Quick Calls is turned off"
        flagKey="ephemeral_huddles"
        secondaryFlagKey="ephemeral_clips"
        canEnable={role === "admin"}
        onEnabled={loadData}
        icon={<Video className="h-6 w-6 text-amber-500" />}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Video className="h-6 w-6 text-indigo-400" />
            <div>
              <h1 className="text-xl font-bold text-white">Live Huddles & Ephemeral Clips</h1>
              <p className="text-xs text-slate-400">
                P2P WebRTC huddles (zero server recording, zero AI) & auto-deleting R2 clips ({role})
              </p>
            </div>
          </div>
          {activeHuddleId && (
            <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-medium text-emerald-300">
              In Huddle: {activeHuddleId.slice(0, 8)}
            </span>
          )}
        </div>

        <label className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            <ShieldAlert className="mr-1 inline h-3.5 w-3.5 text-amber-400" />
            <strong>Consent & Ephemeral Boundary:</strong> Huddles are live P2P only (never recorded or transcribed). Clips auto-delete from TASQ-ONE servers after playback or TTL expiry, but recipients control their own screens/devices.
          </span>
        </label>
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
        {/* Huddles */}
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Active Huddles ({huddles.length})</h2>
            <button
              type="button"
              onClick={handleStartHuddle}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Start Huddle
            </button>
          </div>
          {channels.length > 0 ? (
            <select
              value={targetChannelId}
              onChange={(e) => setTargetChannelId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            >
              <option value="">General Call (no channel)</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  #{ch.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              value={targetChannelId}
              onChange={(e) => setTargetChannelId(e.target.value)}
              placeholder="Optional Channel ID (create a channel in Team Chat for voice clips)"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
          )}
          <div className="space-y-2">
            {huddles.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">Huddle {h.id.slice(0, 8)}</p>
                  <p className="text-[11px] text-slate-400">Started {new Date(h.startedAt).toLocaleTimeString()}</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleHuddleAction(h.id, "join")}
                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-white"
                  >
                    Join
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHuddleAction(h.id, "end")}
                    className="flex items-center gap-1 rounded-lg bg-rose-600/80 px-2.5 py-1 text-white"
                  >
                    <PhoneOff className="h-3 w-3" />
                    End
                  </button>
                </div>
              </div>
            ))}
            {huddles.length === 0 && <p className="text-xs text-slate-500">No active huddles.</p>}
          </div>
        </div>

        {/* Ephemeral Clips */}
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Ephemeral Voice/Video Clips ({clips.length})</h2>
            {!isRecording ? (
              <button
                type="button"
                onClick={handleStartRecording}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Mic className="h-3.5 w-3.5" />
                Record Voice Clip
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopRecording}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Stop & Upload
              </button>
            )}
          </div>

          {playbackUrl && (
            <audio
              controls
              autoPlay
              src={playbackUrl}
              onEnded={handlePlaybackEnded}
              className="w-full"
            />
          )}

          <div className="space-y-2">
            {clips.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">
                    {c.mimeType} • {c.durationSec}s
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Expires {new Date(c.expiresAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handlePlayClip(c.id)}
                  className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-white"
                >
                  <Play className="h-3 w-3" />
                  Play
                </button>
              </div>
            ))}
            {clips.length === 0 && <p className="text-xs text-slate-500">No active ephemeral clips.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
