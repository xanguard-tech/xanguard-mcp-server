# Xanguard MCP Server Troubleshooting

## `key_missing` or `key_unknown` Errors

Verify `XANGUARD_API_KEY` starts with `dt_` (issued via `/apikey` in `@B2B_Xanguard_bot`). Only `xanguard_live_latency` works without a key.

## Stream Settings Changes Not Visible on Running Sockets

After calling `xanguard_configure_stream` (`ocr_mode`, `late_delivery`, `immediate`, `timing`), reconnect any open WebSocket sessions so the new mode takes effect.

## `ocr_mode: "off"` Media Note

Setting `ocr_mode` to `"off"` skips OCR and also disables Phase-2 media recovery when an initial alert arrives with empty `media`. Use `"followup"` for zero-delay text delivery plus async OCR.
