# @xanguard/mcp-server

Official Model Context Protocol (MCP) server and coding-agent skill for [Xanguard](https://xanguard.tech/b2b/)'s sub-second X (Twitter) monitoring and lookup API.

![Xanguard WS Latency](https://img.shields.io/endpoint?url=https://xanguard.tech/badge/latency.json)
[![xanguard-tech/xanguard-mcp-server MCP server](https://glama.ai/mcp/servers/xanguard-tech/xanguard-mcp-server/badges/score.svg)](https://glama.ai/mcp/servers/xanguard-tech/xanguard-mcp-server)

- **Live 7-day B2B WebSocket telemetry (02/01/2027 08:00 UTC, [speed.json](https://xanguard.tech/speed.json)):** `p25 = 170 ms`, **`p50 = 199 ms`**, `p90 = 345 ms`, **`p95 = 421 ms`**, **`p99 = 608 ms`**, `73.2%` under 250 ms, **`99.9%` under 1s** (`n = 239,644` tweets, `2,722` tracked handles), **`100.0%` 30d/90d uptime** (`0` incidents).
- **Pricing:** B2B WebSocket plans start at `$49/mo` (`10` handles), `$99` (`25`), `$129` (`50`), `$449` (`250`), `$1,125` (`1,000`), scaling up to `10,000` handles; optional REST Data from `$149/mo` (`15M` credits) ([pricing](https://xanguard.tech/b2b/pricing/)). Consumer Telegram alerts include 1 handle free in [@Xanguard_bot](https://t.me/Xanguard_bot); free B2B trials are available via [@Xanguard_Support_bot](https://t.me/Xanguard_Support_bot) or [xanguard.tech/contact/](https://xanguard.tech/contact/).

## Zero-Key Quickstart

Run directly over stdio from GitHub (pre-built executable `dist/index.js` is committed):

```bash
npx -y github:xanguard-tech/xanguard-mcp-server
```

Call `xanguard_live_latency` with no API key required to inspect Xanguard's hourly rolling percentiles and 90-day uptime from `https://xanguard.tech/speed.json`.

### Claude Code / Cursor / MCP Client Config

```json
{
  "mcpServers": {
    "xanguard": {
      "command": "npx",
      "args": ["-y", "github:xanguard-tech/xanguard-mcp-server"],
      "env": {
        "XANGUARD_API_KEY": "dt_your_key_here"
      }
    }
  }
}
```

### Local Streamable HTTP Mode

```bash
node dist/index.js --http --port 8788
```

Listens on `http://127.0.0.1:8788/mcp` by default and never logs authorization headers.

## Included Tools (`8`)

| Tool | Auth Required | Description |
|---|---|---|
| `xanguard_live_latency` | No | Fetch hourly B2B WebSocket percentiles and 90-day uptime from `https://xanguard.tech/speed.json`. |
| `xanguard_status` | Yes | Check subscription status, handle usage, active modules, `ocr_mode`, `late_delivery`, `immediate`, `timing`, and REST credit balance. |
| `xanguard_list_targets` | Yes | List all public Twitter/X handles on your watchlist. |
| `xanguard_add_target` | Yes | Add a public Twitter/X handle to real-time monitoring. |
| `xanguard_remove_target` | Yes | Remove a handle from your watchlist. |
| `xanguard_configure_stream` | Yes | Configure `ocr_mode` (`inline`, `followup`, `off`), `late_delivery`, `immediate`, and `timing`. |
| `xanguard_lookup_profile` | Yes | Look up any public Twitter/X profile by handle or numeric user ID. |
| `xanguard_get_tweet` | Yes | Fetch a public Twitter/X post by numeric tweet ID. |

## Important Protocol Notes

1. **Replay (`late_delivery`):** Replayed tweets older than 30 seconds are dropped on reconnect unless `late_delivery` is enabled (`xanguard_configure_stream` with `late_delivery: true` or `PATCH /v1/dt/late-delivery`).
2. **`evt_` cursor prefix:** Native `/v1/dt/realtime/ws` `LOGIN.d.since_id` requires the `evt_` prefix (for example `evt_1900000000000000001`). Bare numeric tweet IDs work only on `/twitter/tweet/websocket?since_id=`.
3. **Disconnect handling (`d.code`):** Branch on `d.code` (never `d.reason`). Stop on `key_missing`, `key_malformed`, `key_unknown`, `key_expired`, `key_deactivated`, `login_invalid`, or `subscription_expired`; sleep `d.retry_after` seconds on `key_blocked`, `ip_blocked`, or `too_many_connections`.
4. **OCR setting note:** Setting `ocr_mode: "off"` also disables Phase-2 media recovery when an initial alert arrives with empty `media`.
5. **REST auth:** Always send `Authorization: Bearer <KEY>` or `X-API-Key: <KEY>` (never `?api_key=`, which returns HTTP `401 key_in_query`).

## Coding-Agent Skill & Plugin Manifests

This repository also ships:

1. `skills/xanguard/SKILL.md`: Compatible coding-agent skill (zero unverified package install commands).
2. `plugin.json`, `mcp.json`, `.mcp.json`, `.claude-plugin/plugin.json`, and `.claude-plugin/marketplace.json`: Portable Agent Plugins v1.1.0 and Claude plugin catalog manifests.
3. `server.json` (Official MCP Registry `io.github.xanguard-tech/xanguard-mcp-server` `v0.1.2` with `.mcpb` desktop bundle, GitHub Actions OIDC via Cosign-verified `mcp-publisher` `v1.8.67`), `glama.json`, and `smithery.yaml`.

## Glama MCP Directory

View the [`xanguard-tech/xanguard-mcp-server` listing on Glama](https://glama.ai/mcp/servers/xanguard-tech/xanguard-mcp-server) to:

1. Browse all 8 tools and inspect the server's quality score.
2. Test the server online before installing using [MCP Inspector](https://glama.ai/mcp/inspector).

## Links

1. [B2B WebSocket & API Docs](https://docs.xanguard.tech/b2b/)
2. [B2B REST Reference](https://docs.xanguard.tech/b2b/rest/)
3. [B2B Pricing](https://xanguard.tech/b2b/pricing/)
4. [Live Speed & Uptime Telemetry](https://xanguard.tech/speed/)
5. [Contact / 24h Evaluation Key](https://xanguard.tech/contact/)

## License

MIT. See [LICENSE](LICENSE). Not affiliated with X Corp.
