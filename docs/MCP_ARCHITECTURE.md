# MCP Client-Server Architecture Demo

This document describes the architecture of the MCP (Model Context Protocol) client-server communication demo available at `/test-mcp`.

## Overview

The demo showcases how a Next.js application communicates with an MCP server (bundle-analysis) to retrieve repository analytics. The architecture demonstrates environment variable passing, logging, and transport mechanisms.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           Browser (Client Side)                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Next.js App - /test-mcp Route                                       │   │
│  │  - BuildsList, BundleSummary, DependencyBreakdown, RouteAssets      │   │
│  └────────────────────────────────┬────────────────────────────────────┘   │
└────────────────────────────────────┼─────────────────────────────────────────┘
                                     │ API Calls
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Next.js Server (App Layer)                            │
│                                                                               │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │  MCP Client (src/lib/mcp-client/index.ts)                          │    │
│  │                                                                      │    │
│  │  • BundleAnalysisClient                                            │    │
│  │  • MCPLoggingManager - Captures server logs in real-time          │    │
│  │  • Connection management                                            │    │
│  └────────────┬───────────────────────────────────┬───────────────────┘    │
│               │                                     │                         │
│               │ Reads Config                        │ Env Variables           │
│               ▼                                     ▼                         │
│  ┌─────────────────────────┐         ┌──────────────────────────────┐      │
│  │  .mcp.json              │         │  .env                         │      │
│  │  • Server command       │         │  • GITHUB_OWNER              │      │
│  │  • Server args          │         │  • GITHUB_REPO               │      │
│  │  • Server path          │         │  • GITHUB_TOKEN              │      │
│  └─────────────────────────┘         └──────────────────────────────┘      │
│                                                                               │
│               │                                                               │
│               │ Passes only allowlisted env (GITHUB_*) to the server          │
│               ▼                                                               │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │  StdioClientTransport                                              │    │
│  │                                                                      │    │
│  │  ⚠️  Currently: stdio (same machine)                               │    │
│  │  🔮 Future: SSE/HTTP transport (distributed deployment)            │    │
│  └────────────────────────────────┬───────────────────────────────────┘    │
└────────────────────────────────────┼─────────────────────────────────────────┘
                                     │ stdio communication
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        MCP Server (bundle-analysis)                          │
│                                                                               │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │  Bundle Analysis Server (Node.js)                                  │    │
│  │                                                                      │    │
│  │  Receives env: GITHUB_OWNER, GITHUB_REPO, GITHUB_TOKEN            │    │
│  │                                                                      │    │
│  │  Available Tools:                                                   │    │
│  │  • list_builds                                                      │    │
│  │  • get_bundle_summary                                              │    │
│  │  • get_dependency_breakdown                                        │    │
│  │  • get_route_assets                                                │    │
│  │  • compare_builds                                                   │    │
│  └────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Key Components

### 1. **MCP Client** (`src/lib/mcp-client/index.ts`)
- Manages connection to MCP server
- Handles environment variable passing
- Implements `BundleAnalysisClient` class with connection lifecycle

### 2. **MCPLoggingManager**
**Important**: Captures and streams logs from the MCP server to the client application in real-time. This provides visibility into server operations, errors, and debugging information.

### 3. **Environment Variable Flow**
Currently reading from `.env` file:
```
GITHUB_OWNER=your-org
GITHUB_REPO=your-repo
GITHUB_TOKEN=your-token
```

**🔐 Production Consideration**: 
In real-world deployments, sensitive credentials should be managed through:
- **AWS Secrets Manager** (AWS)
- **Azure Key Vault** (Azure)
- **Google Secret Manager** (GCP)
- Other secure secret management services

The MCP server only receives an allowlist of variables (least privilege), not all of `process.env`:
```typescript
const REQUIRED_ENV_KEYS = ["GITHUB_TOKEN", "GITHUB_OWNER", "GITHUB_REPO"] as const;
```
Missing values make `connect()` fail with a clear error.

### 4. **Transport Layer**

**Current**: `StdioClientTransport`
- Used when client and server run on the same machine
- Communication via standard input/output streams
- Suitable for development and local demos

**Future**: SSE (Server-Sent Events) / HTTP Transport
- For distributed deployments
- MCP Server deployed on separate infrastructure
- MCP Client in Next.js application on different server
- Enables scalability and separation of concerns

## Data Flow

1. **User Interaction**: User navigates to `/test-mcp` route
2. **API Request**: Frontend components make API calls to Next.js server
3. **MCP Client Initialization**: 
   - Reads `.mcp.json` for server configuration
   - Loads environment variables from `.env`
   - Merges environments for MCP server
4. **Connection**: Client connects via `StdioClientTransport`
5. **Tool Invocation**: Client calls MCP server tools (list_builds, get_bundle_summary, etc.)
6. **Logging**: `MCPLoggingManager` captures server logs
7. **Response**: Server processes request and returns data
8. **Display**: Data rendered in React components

## Running the Demo

1. Ensure `.env` file has required variables:
   ```
   GITHUB_OWNER=your-org
   GITHUB_REPO=your-repo
   GITHUB_TOKEN=your-token
   ```

2. Configure `.mcp.json` with server path:
   ```json
   {
     "mcpServers": {
       "bundle-analysis": {
         "command": "node",
         "args": ["path/to/server.js"]
       }
     }
   }
   ```

3. Navigate to `http://localhost:3000/test-mcp`

## Future Enhancements

- Migrate to HTTP/SSE transport for production
- Implement AWS Secrets Manager integration
- Add authentication layer
- Deploy MCP server independently
- Add monitoring and observability
