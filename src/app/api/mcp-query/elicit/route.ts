import { NextResponse } from "next/server";
import { resolveElicitation } from "@/lib/mcp-client/elicitation";

// Mark as dynamic since this is a POST API route
export const dynamic = "force-dynamic";

/**
 * API Route: POST /api/mcp-query/elicit
 * Receives the user's answer to an elicitation request from the MCP server
 * Body: { id, action: "accept" | "decline" | "cancel", content? }
 */
export async function POST(request: Request) {
  const { id, action, content } = await request.json();

  if (!id || !["accept", "decline", "cancel"].includes(action)) {
    return NextResponse.json(
      { success: false, error: "id and a valid action are required" },
      { status: 400 }
    );
  }

  const resolved = resolveElicitation(
    id,
    action === "accept" ? { action, content } : { action }
  );

  if (!resolved) {
    return NextResponse.json(
      { success: false, error: "Elicitation request not found or expired" },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true });
}
