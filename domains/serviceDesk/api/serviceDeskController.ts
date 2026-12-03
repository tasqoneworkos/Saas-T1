import { z } from "zod";
import { requireRole } from "@/shared/middleware/rbacGuard";
import { assertOrgFeatureEnabledUseCase } from "@/domains/featureFlags";
import { checkRateLimit } from "@/infrastructure/redis/redisClient";
import { ForbiddenError, RateLimitError, ValidationError } from "@/shared/errors/domainErrors";
import { canSeeInternalComment, isSlaBreached } from "../entities/SlaPolicy";
import { serviceDeskRepository } from "../repository/serviceDeskRepository";
import {
  addServiceRequestCommentUseCase,
  createServiceQueueUseCase,
  listServiceRequestCommentsUseCase,
  submitServiceRequestUseCase,
} from "../usecases/serviceDeskUsecases";

const CreateQueueSchema = z
  .object({
    name: z.string().min(2).max(100),
    slaPolicyJson: z
      .object({
        urgentMinutes: z.number().int().min(15).max(10080),
        highMinutes: z.number().int().min(15).max(10080),
        mediumMinutes: z.number().int().min(15).max(10080),
        lowMinutes: z.number().int().min(15).max(20160),
      })
      .strict()
      .optional(),
    cannedResponsesJson: z
      .array(
        z.object({
          title: z.string().min(1).max(80),
          body: z.string().min(1).max(2000),
        })
      )
      .max(25)
      .optional(),
  })
  .strict();

const SubmitRequestSchema = z
  .object({
    queueId: z.string().uuid(),
    subject: z.string().min(3).max(200),
    description: z.string().max(5000).default(""),
    priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  })
  .strict();

const UpdateStatusSchema = z
  .object({
    requestId: z.string().uuid(),
    status: z.enum(["open", "in_progress", "resolved", "closed"]),
  })
  .strict();

const CommentSchema = z
  .object({
    requestId: z.string().uuid(),
    body: z.string().min(1).max(4000),
    isInternal: z.boolean().default(false),
  })
  .strict();

export const serviceDeskController = {
  async listQueues() {
    const context = await requireRole(["admin", "manager", "employee", "guest"]);
    await assertOrgFeatureEnabledUseCase(context, "service_desk");
    return serviceDeskRepository.listQueues(context.orgId);
  },

  async createQueue(body: unknown) {
    const context = await requireRole(["admin", "manager"]);
    await assertOrgFeatureEnabledUseCase(context, "service_desk");
    const parsed = CreateQueueSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError(parsed.error.issues[0]?.message || "Invalid queue.");
    return createServiceQueueUseCase(context, parsed.data);
  },

  async listRequests() {
    const context = await requireRole(["admin", "manager", "employee", "guest"]);
    await assertOrgFeatureEnabledUseCase(context, "service_desk");
    const isAgent = canSeeInternalComment(context.role);
    const rows = await serviceDeskRepository.listRequests(
      context.orgId,
      isAgent ? undefined : context.userId
    );
    return rows.map((r) => ({
      ...r,
      slaBreached: isSlaBreached(r.sla_due_at, r.status),
    }));
  },

  async submitRequest(body: unknown) {
    const context = await requireRole(["admin", "manager", "employee", "guest"]);
    await assertOrgFeatureEnabledUseCase(context, "service_desk");
    const rl = await checkRateLimit(`sd:req:${context.userId}`, 20, 60);
    if (!rl.success) throw new RateLimitError(`Rate limit exceeded. Retry in ${rl.resetInSeconds}s.`);
    const parsed = SubmitRequestSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError(parsed.error.issues[0]?.message || "Invalid request.");
    return submitServiceRequestUseCase(context, parsed.data);
  },

  async updateRequestStatus(body: unknown) {
    const context = await requireRole(["admin", "manager"]);
    await assertOrgFeatureEnabledUseCase(context, "service_desk");
    const parsed = UpdateStatusSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError(parsed.error.issues[0]?.message || "Invalid status.");
    const existing = await serviceDeskRepository.getRequestById(parsed.data.requestId, context.orgId);
    if (!existing) throw new ForbiddenError("Service request not found in your organization.");
    return serviceDeskRepository.updateRequestStatus(
      parsed.data.requestId,
      context.orgId,
      parsed.data.status
    );
  },

  async listComments(requestId: string) {
    const context = await requireRole(["admin", "manager", "employee", "guest"]);
    await assertOrgFeatureEnabledUseCase(context, "service_desk");
    if (!requestId) throw new ValidationError("requestId is required.");
    return listServiceRequestCommentsUseCase(context, requestId);
  },

  async addComment(body: unknown) {
    const context = await requireRole(["admin", "manager", "employee", "guest"]);
    await assertOrgFeatureEnabledUseCase(context, "service_desk");
    const parsed = CommentSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError(parsed.error.issues[0]?.message || "Invalid comment.");
    return addServiceRequestCommentUseCase(context, parsed.data);
  },
};
