#!/usr/bin/env node
import http from "node:http";
import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const BASE_URL = (process.env.XANGUARD_BASE_URL ?? "https://api.xanguard.tech").replace(/\/$/, "");
const SPEED_URL = "https://xanguard.tech/speed.json";

async function xgFetch(path: string, method = "GET", body?: unknown, overrideKey?: string) {
  const key = overrideKey ?? process.env.XANGUARD_API_KEY;
  if (!key) {
    throw new Error(
      "XANGUARD_API_KEY is not set. Provide a dt_ key from @B2B_Xanguard_bot (or request a free 24h evaluation key via @Xanguard_Support_bot / https://xanguard.tech/contact/).",
    );
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "X-API-Key": key,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text };
}

function safeParseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function createXanguardMcp(apiKeyOverride?: string) {
  const server = new McpServer({
    name: "xanguard-mcp-server",
    version: "0.1.0",
  });

  // 1. Zero-key live latency benchmark and 90-day uptime tool
  server.tool(
    "xanguard_live_latency",
    "Fetch Xanguard's hourly measured B2B WebSocket latency percentiles (p25/p50/p90/p95/p99, sample count, and 90-day uptime) from https://xanguard.tech/speed.json. Requires no API key.",
    {},
    async () => {
      const res = await fetch(SPEED_URL, { headers: { Accept: "application/json" } });
      if (!res.ok) {
        throw new Error(`Failed to fetch speed.json: HTTP ${res.status}`);
      }
      const data = await res.text();
      return { content: [{ type: "text", text: data }] };
    },
  );

  // 2. Account status and active stream settings
  server.tool(
    "xanguard_status",
    "Check Xanguard B2B subscription status, tracked handle count, max_handles, active modules, ocr_mode, late_delivery, immediate, timing, and REST credit balance.",
    {},
    async () => {
      const out = await xgFetch("/v1/dt/status", "GET", undefined, apiKeyOverride);
      return { content: [{ type: "text", text: out.body }] };
    },
  );

  // 3. List monitored Twitter/X handles
  server.tool(
    "xanguard_list_targets",
    "List all public Twitter/X handles currently monitored on your Xanguard B2B WebSocket stream.",
    {},
    async () => {
      const out = await xgFetch("/v1/dt/targets", "GET", undefined, apiKeyOverride);
      return { content: [{ type: "text", text: out.body }] };
    },
  );

  // 4. Add a handle to real-time monitoring
  server.tool(
    "xanguard_add_target",
    "Add a public Twitter/X handle to your real-time Xanguard B2B watchlist (tweets, deletes, follows, unfollows, profile updates, and image OCR).",
    {
      handle: z.string().min(1).describe("Twitter/X handle without @, for example elonmusk"),
      client_ref: z.string().optional().describe("Optional client reference tag"),
    },
    async ({ handle, client_ref }) => {
      const out = await xgFetch(
        "/v1/dt/targets",
        "POST",
        { handle: handle.replace(/^@/, ""), ...(client_ref ? { client_ref } : {}) },
        apiKeyOverride,
      );
      return { content: [{ type: "text", text: out.body }] };
    },
  );

  // 5. Remove a handle from real-time monitoring
  server.tool(
    "xanguard_remove_target",
    "Remove a Twitter/X handle from your Xanguard B2B watchlist.",
    {
      handle: z.string().min(1).describe("Twitter/X handle without @"),
    },
    async ({ handle }) => {
      const clean = encodeURIComponent(handle.replace(/^@/, ""));
      const out = await xgFetch(`/v1/dt/targets/${clean}`, "DELETE", undefined, apiKeyOverride);
      return { content: [{ type: "text", text: out.body }] };
    },
  );

  // 6. Configure OCR, late_delivery replay, and immediate/timing mode
  server.tool(
    "xanguard_configure_stream",
    "Update self-serve B2B WebSocket delivery settings: image OCR mode ('inline' | 'followup' | 'off'; note 'off' also disables Phase-2 media recovery when an initial alert arrives with empty media), late_delivery (required for tweet reconnect replay older than 30 seconds up to 15 minutes and 24h delayed recovery), and immediate/timing (early twitter.post.new frame plus received_at/sent_at epoch-ms timestamps).",
    {
      ocr_mode: z.enum(["inline", "followup", "off"]).optional(),
      late_delivery: z.boolean().optional(),
      immediate: z.boolean().optional(),
      timing: z.boolean().optional(),
    },
    async ({ ocr_mode, late_delivery, immediate, timing }) => {
      const results: Record<string, unknown> = {};
      if (ocr_mode !== undefined) {
        const res = await xgFetch("/v1/dt/ocr", "PATCH", { mode: ocr_mode }, apiKeyOverride);
        results.ocr = safeParseJson(res.body);
      }
      if (late_delivery !== undefined) {
        const res = await xgFetch(
          "/v1/dt/late-delivery",
          "PATCH",
          { enabled: late_delivery },
          apiKeyOverride,
        );
        results.late_delivery = safeParseJson(res.body);
      }
      if (immediate !== undefined || timing !== undefined) {
        const res = await xgFetch(
          "/v1/dt/immediate",
          "PATCH",
          { immediate, timing },
          apiKeyOverride,
        );
        results.immediate = safeParseJson(res.body);
      }
      return { content: [{ type: "text", text: JSON.stringify(results, null, 2) }] };
    },
  );

  // 7. Live profile lookup for any public X handle or numeric user ID
  server.tool(
    "xanguard_lookup_profile",
    "Fetch live public Twitter/X profile metadata (user ID, bio, followers, following, verified badge, avatar, banner) for any handle or numeric user ID.",
    {
      handle: z.string().optional().describe("Twitter/X handle without @"),
      user_id: z.string().optional().describe("Numeric X user ID (survives handle renames)"),
    },
    async ({ handle, user_id }) => {
      if (!handle && !user_id) {
        throw new Error("Provide either handle or user_id.");
      }
      const path = user_id
        ? `/v1/dt/profile-lookup/id/${encodeURIComponent(user_id)}`
        : `/v1/dt/profile-lookup/${encodeURIComponent((handle ?? "").replace(/^@/, ""))}`;
      const out = await xgFetch(path, "GET", undefined, apiKeyOverride);
      return { content: [{ type: "text", text: out.body }] };
    },
  );

  // 8. Single tweet lookup by ID
  server.tool(
    "xanguard_get_tweet",
    "Fetch a public Twitter/X post by numeric tweet ID via GET /v1/dt/tweet/{id}.",
    {
      tweet_id: z.string().min(5).describe("Numeric X tweet ID"),
    },
    async ({ tweet_id }) => {
      const out = await xgFetch(
        `/v1/dt/tweet/${encodeURIComponent(tweet_id)}`,
        "GET",
        undefined,
        apiKeyOverride,
      );
      return { content: [{ type: "text", text: out.body }] };
    },
  );

  return server;
}

async function main() {
  const args = process.argv.slice(2);
  const isHttp = args.includes("--http");
  if (!isHttp) {
    const server = createXanguardMcp();
    const transport = new StdioServerTransport();
    await server.connect(transport);
    return;
  }

  const portIdx = args.indexOf("--port");
  const port = portIdx !== -1 ? Number(args[portIdx + 1]) : Number(process.env.PORT ?? 8788);
  const sessions = new Map<string, StreamableHTTPServerTransport>();

  const httpServer = http.createServer(async (req, res) => {
    if (req.url !== "/mcp") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, name: "@xanguard/mcp-server", endpoint: "/mcp" }));
      return;
    }
    const authHeader =
      req.headers.authorization?.replace(/^Bearer\s+/i, "") ||
      (req.headers["x-api-key"] as string | undefined);
    const sessionId = req.headers["mcp-session-id"] as string | undefined;
    let transport = sessionId ? sessions.get(sessionId) : undefined;
    if (!transport) {
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => {
          sessions.set(id, transport!);
        },
      });
      const mcp = createXanguardMcp(authHeader);
      await mcp.connect(transport);
    }
    await transport.handleRequest(req, res);
  });

  httpServer.listen(port, "127.0.0.1", () => {
    console.error(`Xanguard Streamable HTTP MCP server listening on http://127.0.0.1:${port}/mcp`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
