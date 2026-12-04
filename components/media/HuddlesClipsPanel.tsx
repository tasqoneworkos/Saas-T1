"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Mic, PhoneCall, PhoneOff, Play, ShieldAlert, Video } from "lucide-react";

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
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [playbackToken, setPlaybackToken] = useState<string | null>(null);
  const [playingClipId, setPlayingClipId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const loadData = useCallback(async () => {
    setErrorMsg(null);
    const [hRes, cRes] = await Promise.all([
      fetch("/api/v1/media/huddles", { cache: "no-store" }),
      fetch("/api/v1/media/clips", { cache: "no-store" }),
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
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStartHuddle = async () => {
    if (!consentChecked) {
      setErrorMsg("Please acknowledge the ephemeral privacy & consent notice before starting a huddle.");
      return;
    }
    setErrorMsg(null);
    const res = await fetch("/api/v1/media/huddles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channelId: targetChannelId.trim() || null }),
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
    const res = await fetch("/api/v1/media/huddles", {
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
    if (!targetChannelId.trim()) {
      setErrorMsg("Enter a Channel UUID to target the ephemeral voice/video clip.");
      return;
    }
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const res = await fetch("/api/v1/media/clips", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channelId: targetChannelId.trim(),
            mimeType: "audio/webm",
            sizeBytes: Math.max(1, blob.size),
            durationSec: 5,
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
      <div className="mx-auto max-w-4xl rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-amber-200">
        <div className="flex items-center gap-3">
          <Video className="h-6 w-6 text-amber-400" />
          <h1 className="text-lg font-semibold">Quick Calls is turned off</h1>
        </div>
        <p className="mt-2 text-sm text-amber-100/80">
          Quick Calls and short voice clips are not turned on for your company right now. Ask your admin to turn them on in settings.
        </p>
      </div>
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
          <input
            value={targetChannelId}
            onChange={(e) => setTargetChannelId(e.target.value)}
            placeholder="Optional Channel UUID"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
          />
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
