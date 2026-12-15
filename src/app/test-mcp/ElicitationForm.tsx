"use client";

import { useState } from "react";

/**
 * An elicitation request sent by the MCP server through the query stream
 */
export type ElicitationRequest = {
  id: string;
  message: string;
  requestedSchema: {
    properties?: Record<string, { type?: string; title?: string; description?: string }>;
    required?: string[];
  };
};

type ElicitationFormProps = {
  request: ElicitationRequest;
  onAnswered: () => void;
};

/**
 * Renders a form for the MCP server's elicitation request and posts the answer back
 */
export default function ElicitationForm({ request, onAnswered }: ElicitationFormProps) {
  const fields = Object.entries(request.requestedSchema.properties ?? {});
  const required = request.requestedSchema.required ?? [];
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (action: "accept" | "cancel") => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/mcp-query/elicit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: request.id,
          action,
          content: action === "accept" ? values : undefined,
        }),
      });
      if (!res.ok) {
        throw new Error(`Failed to send answer (status ${res.status})`);
      }
      onAnswered();
    } catch (err: any) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  const missingRequired = required.some((key) => !values[key]?.trim());

  return (
    <div
      style={{
        marginTop: "1.5rem",
        padding: "1.5rem",
        background: "white",
        borderRadius: "8px",
        border: "2px solid #f59e0b",
      }}
    >
      <div style={{ fontWeight: "600", marginBottom: "0.75rem", color: "#92400e" }}>
        ❓ The MCP server needs more information
      </div>
      <p style={{ margin: "0 0 1rem", color: "#334155" }}>{request.message}</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!missingRequired) send("accept");
        }}
        style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
      >
        {fields.map(([key, field]) => (
          <label key={key} style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            <span style={{ fontSize: "0.875rem", fontWeight: "600", color: "#475569" }}>
              {field.title ?? key}
              {required.includes(key) && " *"}
            </span>
            <input
              type="text"
              value={values[key] ?? ""}
              onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
              placeholder={field.description}
              disabled={submitting}
              style={{
                padding: "0.5rem 0.75rem",
                fontSize: "0.95rem",
                border: "1px solid #cbd5e1",
                borderRadius: "6px",
                fontFamily: "monospace",
              }}
            />
          </label>
        ))}

        {error && <div style={{ color: "#dc2626", fontSize: "0.875rem" }}>{error}</div>}

        <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
          <button
            type="submit"
            disabled={submitting || missingRequired}
            style={{
              padding: "0.5rem 1.5rem",
              background: submitting || missingRequired ? "#ccc" : "#4285f4",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: submitting || missingRequired ? "not-allowed" : "pointer",
              fontWeight: "600",
            }}
          >
            Submit
          </button>
          <button
            type="button"
            onClick={() => send("cancel")}
            disabled={submitting}
            style={{
              padding: "0.5rem 1.5rem",
              background: "#f1f5f9",
              color: "#334155",
              border: "1px solid #cbd5e1",
              borderRadius: "6px",
              cursor: submitting ? "not-allowed" : "pointer",
            }}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
