import type { ElicitResult } from "@modelcontextprotocol/sdk/types.js";

// Stop waiting for the browser after this long and decline the server's request
const ELICITATION_TIMEOUT_MS = 5 * 60 * 1000;

type PendingElicitation = {
  resolve: (result: ElicitResult) => void;
  timer: ReturnType<typeof setTimeout>;
};

// Requests waiting for the browser's answer, keyed by request id.
// Stored on globalThis because Next.js can load this module separately per route,
// and the stream route and the answer route must share the same map.
const globalForElicitation = globalThis as typeof globalThis & {
  __pendingElicitations?: Map<string, PendingElicitation>;
};
const pending = (globalForElicitation.__pendingElicitations ??= new Map<string, PendingElicitation>());

export function waitForElicitationAnswer(id: string): Promise<ElicitResult> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      resolve({ action: "decline" });
    }, ELICITATION_TIMEOUT_MS);
    pending.set(id, { resolve, timer });
  });
}

export function resolveElicitation(id: string, result: ElicitResult): boolean {
  const entry = pending.get(id);
  if (!entry) return false;
  clearTimeout(entry.timer);
  pending.delete(id);
  entry.resolve(result);
  return true;
}
