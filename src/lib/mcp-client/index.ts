import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  ElicitRequestSchema,
  type ElicitRequest,
  type ElicitResult,
} from "@modelcontextprotocol/sdk/types.js";

import { config as dotenvConfig } from "dotenv";

import { loadMcpConfig, MCPLoggingManager, type MCPLogMessage, type LogCallback } from "./utils";
import * as tools from "./tools";

// Load .env file if not already loaded (for non-Next.js contexts)
if (!process.env.GITHUB_TOKEN) {
  dotenvConfig();
}

// Only these variables are passed to the MCP server (least privilege)
const REQUIRED_ENV_KEYS = [ /** "GITHUB_TOKEN", **/  "GITHUB_OWNER", "GITHUB_REPO"] as const;

export type ElicitCallback = (params: ElicitRequest["params"]) => Promise<ElicitResult>;

export class BundleAnalysisClient {
  private client: Client;
  private transport: StdioClientTransport;
  private connected = false;
  private loggingManager: MCPLoggingManager;
  private missingEnvKeys: string[];
  private elicitCallback: ElicitCallback | null = null;

  constructor() {
    this.client = new Client(
      {
        name: "find-technicians-client",
        version: "1.0.0",
      },
      {
        capabilities: { elicitation: {} },
      },
    );

    // The server asks for missing input (e.g. build IDs); the UI answers via onElicit()
    this.client.setRequestHandler(ElicitRequestSchema, async (request) => {
      if (!this.elicitCallback) return { action: "decline" };
      return this.elicitCallback(request.params);
    });

    // Initialize logging manager
    this.loggingManager = new MCPLoggingManager();

    // Load server config from .mcp.json
    const serverConfig = loadMcpConfig();

    // Pass only the required variables to the MCP server, not all of process.env
    const mcpEnv: Record<string, string> = {};
    for (const key of REQUIRED_ENV_KEYS) {
      const value = process.env[key];
      if (value) mcpEnv[key] = value;
    }
    Object.assign(mcpEnv, serverConfig.env);
    this.missingEnvKeys = REQUIRED_ENV_KEYS.filter((key) => !mcpEnv[key]);

    this.transport = new StdioClientTransport({
      command: serverConfig.command,
      args: serverConfig.args,
      env: mcpEnv,
    });
  }

  async connect() {
    if (this.connected) return;

    if (this.missingEnvKeys.length > 0) {
      throw new Error(
        `Missing required environment variables for bundle-analysis MCP server: ${this.missingEnvKeys.join(", ")}`,
      );
    }

    await this.client.connect(this.transport);

    // Set up logging handler
    this.loggingManager.setupLoggingHandler(this.client);

    this.connected = true;
    console.log("✅ Connected to bundle-analysis MCP server");
  }

  // Register a callback to receive log messages
  onLog(callback: LogCallback) {
    this.loggingManager.onLog(callback);
  }

  // Remove a log callback
  offLog(callback: LogCallback) {
    this.loggingManager.offLog(callback);
  }

  // Register the callback that answers the server's elicitation requests
  onElicit(callback: ElicitCallback) {
    this.elicitCallback = callback;
  }

  getClient(): Client {
    return this.client;
  }

  isConnected(): boolean {
    return this.connected;
  }

  async disconnect() {
    if (this.connected) {
      await this.client.close();
      this.loggingManager.clearCallbacks();
      this.connected = false;
    }
  }
}

// Export singleton instance
export const mcpClient = new BundleAnalysisClient();

// Export tools for direct use
export { tools };

// Re-export types from utils for convenience
export type { MCPLogMessage, LogCallback };
