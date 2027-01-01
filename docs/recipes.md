# Xanguard MCP Server Integration Recipes

## Claude Code, Cursor, Windsurf, Codex & OpenCode Config

Add the Xanguard MCP server to your client's MCP configuration file:

```json
{
  "mcpServers": {
    "xanguard": {
      "command": "npx",
      "args": ["-y", "github:xanguard-tech/xanguard-mcp-server"],
      "env": {
        "XANGUARD_API_KEY": "dt_your_api_key_here"
      }
    }
  }
}
```

## Streamable HTTP Mode for Remote / Container Agents

```bash
npx -y github:xanguard-tech/xanguard-mcp-server --http --port 8788
```

Connect Streamable HTTP clients to `http://127.0.0.1:8788/mcp`.

## Tool Call Examples

### 1. Zero-Key Live Telemetry Check (`xanguard_live_latency`)

```json
{"name": "xanguard_live_latency", "arguments": {}}
```

### 2. Enable Low-Latency Mode (`xanguard_configure_stream`)

```json
{
  "name": "xanguard_configure_stream",
  "arguments": {
    "immediate": true,
    "timing": true,
    "ocr_mode": "followup",
    "late_delivery": true
  }
}
```

### 3. Manage Watchlist (`xanguard_add_target` & `xanguard_lookup_profile`)

```json
{"name": "xanguard_add_target", "arguments": {"handle": "elonmusk"}}
```

```json
{"name": "xanguard_lookup_profile", "arguments": {"handle": "VitalikButerin"}}
```
