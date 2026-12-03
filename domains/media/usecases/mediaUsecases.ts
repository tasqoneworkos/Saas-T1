import crypto from "crypto";
import { RequestContext } from "@/shared/types/context";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/shared/errors/domainErrors";
import { recordActivityLogUseCase } from "@/domains/activity";
import {
  getR2PresignedPutUrl,
  getR2PresignedGetUrl,
  deleteR2Object,
} from "@/infrastructure/storage/r2Storage";
import {
  buildEphemeralObjectKey,
  isClipExpired,
  validateClipConstraints,
} from "../entities/EphemeralMediaPolicy";
import { IMediaRepository, mediaRepository } from "../repository/mediaRepository";

export interface R2MediaAdapter {
  getPresignedPutUrl(key: string, mimeType: string): Promise<{ uploadUrl: string; fileUrl: string }>;
  getPresignedGetUrl(key: string, expiresInSeconds: number): Promise<string>;
  deleteObject(key: string): Promise<boolean>;
}

function getDefaultR2Adapter(): R2MediaAdapter {
  const bucket = process.env.CLOUDFLARE_R2_BUCKET || "tasq-attachments";
  const endpoint = process.env.CLOUDFLARE_R2_ENDPOINT || "";
  const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || "";
  const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || "";

  return {
    getPresignedPutUrl: (key, contentType) =>
      getR2PresignedPutUrl({ bucket, key, endpoint, accessKeyId, secretAccessKey, contentType, expiresInSeconds: 180 }),
    getPresignedGetUrl: (key, expiresInSeconds) =>
      getR2PresignedGetUrl({ bucket, key, endpoint, accessKeyId, secretAccessKey, expiresInSeconds }),
    deleteObject: (key) =>
      deleteR2Object({ bucket, key, endpoint, accessKeyId, secretAccessKey }),
  };
}

function hashPlaybackToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

export async function startHuddleUseCase(
  context: RequestContext,
  input: { channelId?: string | null },
  repo: IMediaRepository = mediaRepository
) {
  if (context.role === "guest") {
    throw new ForbiddenError("Guests cannot start huddles.");
  }
  const huddle = await repo.createHuddle({
    orgId: context.orgId,
    channelId: input.channelId ?? null,
    startedBy: context.userId,
  });
  await recordActivityLogUseCase({
    orgId: context.orgId,
    actorId: context.userId,
    action: "huddle.started",
    entity: "huddles",
    entityId: huddle.id,
    diff: { channelId: huddle.channelId },
  });
  return huddle;
}

export async function updateHuddleParticipationUseCase(
  context: RequestContext,
  input: { huddleId: string; action: "join" | "leave" | "end" },
  repo: IMediaRepository = mediaRepository
) {
  const huddle = await repo.getHuddleById(input.huddleId, context.orgId);
  if (!huddle) {
    throw new NotFoundError("Huddle not found in your organization.");
  }
  if (input.action === "join") {
    if (huddle.endedAt) throw new ValidationError("Huddle has already ended.");
    await repo.joinHuddle(huddle.id, context.userId, context.orgId);
    return { status: "joined", huddleId: huddle.id };
  }
  if (input.action === "leave") {
    await repo.leaveHuddle(huddle.id, context.userId, context.orgId);
    return { status: "left", huddleId: huddle.id };
  }
  if (huddle.startedBy !== context.userId && context.role !== "admin" && context.role !== "manager") {
    throw new ForbiddenError("Only the huddle starter or an Admin/Manager can end this huddle.");
  }
  await repo.endHuddle(huddle.id, context.orgId);
  await recordActivityLogUseCase({
    orgId: context.orgId,
    actorId: context.userId,
    action: "huddle.ended",
    entity: "huddles",
    entityId: huddle.id,
  });
  return { status: "ended", huddleId: huddle.id };
}

export async function createClipUploadUseCase(
  context: RequestContext,
  input: {
    channelId?: string | null;
    dmRecipientId?: string | null;
    mimeType: string;
    sizeBytes: number;
    durationSec: number;
    deletePolicy?: "all_played_or_ttl" | "ttl_only";
    ttlHours?: number;
  },
  repo: IMediaRepository = mediaRepository,
  r2: R2MediaAdapter = getDefaultR2Adapter()
) {
  if (context.role === "guest") {
    throw new ForbiddenError("Guests cannot upload ephemeral clips.");
  }
  if (!input.channelId && !input.dmRecipientId) {
    throw new ValidationError("A clip must target either a channelId or dmRecipientId.");
  }
  const check = validateClipConstraints({
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    durationSec: input.durationSec,
    ttlHours: input.ttlHours,
  });
  if (!check.ok) {
    throw new ValidationError(check.reason);
  }

  const clipId = crypto.randomUUID();
  const objectKey = buildEphemeralObjectKey(context.orgId, clipId);
  const expiresAt = new Date(Date.now() + check.ttlHours * 3600 * 1000).toISOString();

  const { uploadUrl } = await r2.getPresignedPutUrl(objectKey, input.mimeType);
  const clip = await repo.createClip({
    id: clipId,
    orgId: context.orgId,
    senderId: context.userId,
    channelId: input.channelId ?? null,
    dmRecipientId: input.dmRecipientId ?? null,
    objectKey,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    durationSec: input.durationSec,
    deletePolicy: input.deletePolicy ?? "all_played_or_ttl",
    expiresAt,
  });

  await recordActivityLogUseCase({
    orgId: context.orgId,
    actorId: context.userId,
    action: "ephemeral_clip.created",
    entity: "ephemeral_media",
    entityId: clip.id,
    diff: { mimeType: clip.mimeType, durationSec: clip.durationSec, expiresAt: clip.expiresAt },
  });

  return { clip, uploadUrl };
}

export async function getClipPlaybackUrlUseCase(
  context: RequestContext,
  clipId: string,
  repo: IMediaRepository = mediaRepository,
  r2: R2MediaAdapter = getDefaultR2Adapter()
) {
  const clip = await repo.getClipById(clipId, context.orgId);
  if (!clip || clip.deletedAt || !clip.objectKey) {
    throw new NotFoundError("Ephemeral clip not found or already deleted.");
  }
  if (clip.dmRecipientId && clip.dmRecipientId !== context.userId && clip.senderId !== context.userId) {
    throw new ForbiddenError("You are not a recipient of this DM clip.");
  }
  // Layer 2: Lazy deletion on access after expires_at
  if (isClipExpired(clip.expiresAt)) {
    await r2.deleteObject(clip.objectKey).catch(() => false);
    await repo.markClipDeleted(clip.id, clip.orgId);
    throw new NotFoundError("Ephemeral clip has expired and been deleted.");
  }

  const playbackToken = crypto.randomBytes(24).toString("hex");
  await repo.recordPlaybackToken({
    mediaId: clip.id,
    userId: context.userId,
    orgId: context.orgId,
    playbackTokenHash: hashPlaybackToken(playbackToken),
  });

  const playbackUrl = await r2.getPresignedGetUrl(clip.objectKey, 60);
  return { clipId: clip.id, playbackUrl, playbackToken, expiresInSeconds: 60 };
}

export async function completeClipPlaybackUseCase(
  context: RequestContext,
  input: { clipId: string; playbackToken: string },
  repo: IMediaRepository = mediaRepository,
  r2: R2MediaAdapter = getDefaultR2Adapter()
) {
  const clip = await repo.getClipById(input.clipId, context.orgId);
  if (!clip || clip.deletedAt) {
    return { deleted: true, reason: "already_deleted" };
  }

  const { verified, playedCount } = await repo.markPlaybackCompleted({
    mediaId: clip.id,
    userId: context.userId,
    orgId: context.orgId,
    playbackTokenHash: hashPlaybackToken(input.playbackToken),
  });
  if (!verified) {
    throw new ForbiddenError("Invalid playback completion token.");
  }

  // Layer 1: Immediate deletion once all recipients have played (when policy is all_played_or_ttl)
  if (clip.deletePolicy === "all_played_or_ttl") {
    const expected = await repo.countExpectedRecipients(clip);
    if (playedCount >= expected) {
      if (clip.objectKey) {
        await r2.deleteObject(clip.objectKey).catch(() => false);
      }
      await repo.markClipDeleted(clip.id, clip.orgId);
      return { deleted: true, reason: "all_recipients_played" };
    }
  }

  return { deleted: false, playedCount };
}

export async function sweepExpiredEphemeralMediaUseCase(
  repo: IMediaRepository = mediaRepository,
  r2: R2MediaAdapter = getDefaultR2Adapter()
): Promise<{ sweptCount: number }> {
  const expired = await repo.listExpiredUndeletedClips(100);
  let sweptCount = 0;
  for (const clip of expired) {
    if (clip.objectKey) {
      await r2.deleteObject(clip.objectKey).catch(() => false);
    }
    await repo.markClipDeleted(clip.id, clip.orgId);
    sweptCount++;
  }
  return { sweptCount };
}
