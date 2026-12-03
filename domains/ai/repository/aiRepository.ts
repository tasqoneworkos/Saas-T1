import { createAdminClient } from "@/infrastructure/supabase/supabaseServer";
import { IndexableAiSource } from "../entities/AiGuardrails";

export interface EmbeddedChunkRecord {
  id: string;
  orgId: string;
  sourceType: IndexableAiSource;
  sourceId: string;
  chunkText: string;
  embedding: number[];
  updatedAt: string;
}

export interface IAiRepository {
  upsertEmbedding(input: {
    orgId: string;
    sourceType: IndexableAiSource;
    sourceId: string;
    chunkText: string;
    embedding: number[];
  }): Promise<void>;
  listOrgEmbeddings(orgId: string, limit?: number): Promise<EmbeddedChunkRecord[]>;
  fetchSummarySourceText(
    orgId: string,
    targetType: "task" | "doc" | "message" | "sprint" | "standup" | "catchup",
    targetId?: string
  ): Promise<string[]>;
}

function parsePgVector(raw: unknown): number[] {
  if (Array.isArray(raw)) return raw.map(Number);
  if (typeof raw === "string") {
    return raw
      .replace(/^\[|\]$/g, "")
      .split(",")
      .filter(Boolean)
      .map(Number);
  }
  return [];
}

export class SupabaseAiRepository implements IAiRepository {
  async upsertEmbedding(input: {
    orgId: string;
    sourceType: IndexableAiSource;
    sourceId: string;
    chunkText: string;
    embedding: number[];
  }): Promise<void> {
    const admin = createAdminClient();
    const vectorLiteral = `[${input.embedding.join(",")}]`;
    const { error } = await (admin.from("content_embeddings") as any).upsert(
      {
        org_id: input.orgId,
        source_type: input.sourceType,
        source_id: input.sourceId,
        chunk_text: input.chunkText,
        embedding: vectorLiteral,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "org_id,source_type,source_id" }
    );
    if (error) throw new Error(`Failed to upsert embedding: ${error.message}`);
  }

  async listOrgEmbeddings(orgId: string, limit: number = 200): Promise<EmbeddedChunkRecord[]> {
    const admin = createAdminClient();
    const { data, error } = await (admin.from("content_embeddings") as any)
      .select("id, org_id, source_type, source_id, chunk_text, embedding, updated_at")
      .eq("org_id", orgId)
      .order("updated_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(`Failed to list embeddings: ${error.message}`);
    return (data ?? []).map((r: any) => ({
      id: r.id,
      orgId: r.org_id,
      sourceType: r.source_type,
      sourceId: r.source_id,
      chunkText: r.chunk_text,
      embedding: parsePgVector(r.embedding),
      updatedAt: r.updated_at,
    }));
  }

  async fetchSummarySourceText(
    orgId: string,
    targetType: "task" | "doc" | "message" | "sprint" | "standup" | "catchup",
    targetId?: string
  ): Promise<string[]> {
    const admin = createAdminClient();
    if (targetType === "doc" && targetId) {
      const { data } = await (admin.from("doc_pages") as any)
        .select("title, content_markdown")
        .eq("org_id", orgId)
        .eq("id", targetId)
        .is("deleted_at", null)
        .maybeSingle();
      return data ? [`Doc: ${data.title}\n${data.content_markdown}`] : [];
    }
    if (targetType === "message" && targetId) {
      const { data } = await (admin.from("messages") as any)
        .select("body, created_at")
        .eq("org_id", orgId)
        .eq("channel_id", targetId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(30);
      return (data ?? []).map((m: any) => `[${m.created_at}] ${m.body}`);
    }
    // Tasks / sprint / standup / catchup (never queries ephemeral_media)
    const { data } = await (admin.from("tasks") as any)
      .select("id, title, status, priority, updated_at")
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(25);
    return (data ?? []).map(
      (t: any) => `[Task ${t.id}] (${t.status}/${t.priority}) ${t.title}`
    );
  }
}

export const aiRepository = new SupabaseAiRepository();
