import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const dns = await import("node:dns");
      dns.setDefaultResultOrder?.("ipv4first");
      const net = await import("node:net");
      (net as any).setDefaultAutoSelectFamilyAttemptTimeout?.(500);
    } catch {
      // Non-Node / Workers compatibility
    }
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;

