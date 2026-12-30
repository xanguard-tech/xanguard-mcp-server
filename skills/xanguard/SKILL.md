---
name: xanguard
description: "Integrate Xanguard's real-time Twitter/X WebSocket and REST API for live posts, deletes, follows, profile changes, image OCR, reconnect replay, and twitterapi.io migration."
version: "1.1.0"
author: Xanguard
license: MIT
category: api-development
tags: [twitter, x, websocket, rest-api, real-time, mcp, crypto]
allowed-tools: []
---

# Xanguard Real-Time Twitter/X API

## Overview

Guide for integrating Xanguard's B2B real-time Twitter/X WebSocket and REST API (`https://api.xanguard.tech`, `wss://api.xanguard.tech`). Covers live tweet, reply, quote, repost, deleted-tweet, follow/unfollow, new-follower, and profile-change streaming, `feed_enrich` metadata (`data.poll`, `data.card`, `data.article`, and MP4 variants on `twitter.post.update`), configurable image OCR, reconnect replay, bulk REST lookups, and drop-in `twitterapi.io` migration.

Xanguard runs on proprietary real-time infrastructure. Live measured B2B WebSocket 7-day median detection is 196 ms (p95 411 ms, p99 602 ms, 99.9% under 1 second across 219,990 events, 100.0% 90-day uptime as of 30/12/2026) at `https://xanguard.tech/speed.json`.

## Prerequisites

1. An active Xanguard B2B API key (`dt_` prefix, paid plans start at `$49/mo` for 10 tracked handles, `$99/mo` for 25, `$129/mo` for 50, up to 10,000 handles; free 24-hour evaluation keys are available via `@Xanguard_Support_bot` or `https://xanguard.tech/contact/`).
2. Read the key from `XANGUARD_API_KEY`; never hardcode or commit keys.
3. Pass REST keys via `Authorization: Bearer <KEY>` or `X-API-Key: <KEY>` only (never `?api_key=`, which returns HTTP `401 key_in_query`).
4. Never ask users for X/Twitter passwords, session cookies, or login tokens.

## Instructions

1. **Choose the right route:**
   1. Native multi-event WebSocket: `wss://api.xanguard.tech/v1/dt/realtime/ws`.
   2. Drop-in `twitterapi.io` WebSocket: `wss://api.xanguard.tech/twitter/tweet/websocket` with HTTP upgrade header `x-api-key: <KEY>` and optional `?since_id=<tweet_id_or_evt_id>` or `?since_time=<epoch_ms>`.
   3. REST API: `https://api.xanguard.tech`.
2. **Native WebSocket lifecycle:**
   1. Wait for `op: 10` (`HELLO`) with `d.heartbeat_interval` (`30000` ms).
   2. Within 15 seconds, send `op: 2` (`LOGIN`) with `{"api_key": "<KEY>"}` and optional `since_id` (must include the `evt_` prefix, for example `evt_1900000000000000001`). Bare numeric tweet IDs work only on `/twitter/tweet/websocket?since_id=`.
   3. Wait for `op: 4` (`READY`), then start sending `op: 1` heartbeats every `heartbeat_interval` (server answers `op: 11`).
   4. Handle `op: 0` events: `twitter.post.new`, `twitter.post.update` (merge non-destructively into the matching `twitter.post.new` record by `event_id`; carries `data.poll`, `data.card`, `data.article`, and MP4 variants on `feed_enrich` keys), `twitter.tweet.deleted`, `twitter.following.new`, `twitter.following.removed`, `twitter.follower.new`, and `twitter.profile.update`.
3. **Replay rule (`late_delivery`):**
   1. Replayed tweets older than 30 seconds are silently dropped on reconnect unless `late_delivery` is enabled via `PATCH /v1/dt/late-delivery` (`{"enabled": true}`) or `/late on` in `@B2B_Xanguard_bot`.
   2. Non-tweet ledger events replay up to 15 minutes with no `replayed` flag.
   3. Advance `since_id` only on `twitter.post.new` frames whose `event_id` starts with `evt_` (never on `twitter.post.update`, `evt_del_*`, or `evt_sp_*`).
4. **Core REST routes:**
   1. `GET /v1/dt/status`, `GET`/`POST`/`DELETE /v1/dt/targets`.
   2. `GET`/`PATCH /v1/dt/ocr` (`inline`, `followup`, or `off`; note `off` also disables Phase-2 media recovery when an initial alert arrives with empty `media`).
   3. `GET`/`PATCH /v1/dt/late-delivery` (`{"enabled": true}`).
   4. `GET`/`PATCH /v1/dt/immediate` (`{"immediate": true, "timing": true}` for early replies/quotes/reposts plus `data.received_at` and `data.sent_at` epoch-ms timestamps on tweet frames).
   5. `GET /v1/dt/profile-lookup/{handle}`, `GET /v1/dt/profile-lookup/id/{user_id}`, `GET /v1/dt/tweet/{id}`.
   6. `GET /v1/dt/events/{event_id}` (live in production; 60-minute retention for `evt_del_` with flat `tweet_id`, `text`, and `detected_at_ms` fields).
   7. REST Data add-on routes under `/twitter/tweets`, `/twitter/user/info`, `/twitter/user/last_tweets`, `/twitter/user/batch_info_by_ids`, `/twitter/user/followings`, and `/oapi/my/info`.
5. **Deduplication:**
   1. Tweets: deduplicate by `event_id`.
   2. Follow/unfollow/follower events: deduplicate by `event_id + ":" + data.id`.
   3. Deleted tweets: deduplicate by `event_id + ":" + data.tweet_id` only when `data.tweet_id` is non-null (never dedupe `tweet_id: null`).

## Output

Confirm connection health by verifying `op: 4` (`READY`) or `{"event_type":"connected"}` on WebSocket, and HTTP `200 OK` with `{"ok": true}` on `GET /v1/dt/status`. For latency benchmarks, exclude `replayed`, `delayed`, and `twitter.post.update` frames, and compare against `https://xanguard.tech/speed.json`.

## Error Handling

1. **Always branch disconnects on `d.code` (never `d.reason`).**
2. **Fatal codes (stop reconnecting):** `key_missing`, `key_malformed`, `key_unknown`, `key_expired`, `key_deactivated`, `login_invalid`, `subscription_expired`.
3. **Temporary backoff codes (sleep `d.retry_after` seconds):** `key_blocked`, `ip_blocked`, `too_many_connections`.
4. **Handshake IP block rule:** 5 failed handshakes within 60 seconds (wrong or empty key, malformed `LOGIN`, 15-second `login_timeout`, or a non-text frame sent before `LOGIN`) trigger a 1-hour IP block.
5. **Rate and connection limits:** 30 req/s per key on `/v1/dt/*`, 60 WS upgrade attempts/minute per IP, and 5 concurrent WebSocket connections per key (10 on plans of 125+ tracked handles).

## Examples

Illustrative workflow (no key stored in repository):

```text
User request: Connect to Xanguard Native WebSocket using XANGUARD_API_KEY and replay missed tweets from the last 15 minutes.
Inputs: XANGUARD_API_KEY environment variable and last seen evt_ event ID.
Expected result: Calls PATCH /v1/dt/late-delivery with {"enabled": true}, connects to wss://api.xanguard.tech/v1/dt/realtime/ws, sends op 2 LOGIN with evt_-prefixed since_id, receives op 4 READY, starts op 1 heartbeats, and streams missed and live events.
```

## Resources

1. B2B WebSocket and API Docs: `https://docs.xanguard.tech/b2b/`
2. B2B REST Reference: `https://docs.xanguard.tech/b2b/rest/`
3. OpenAPI Specification: `https://docs.xanguard.tech/openapi.json`
4. Full LLM Reference: `https://docs.xanguard.tech/llms-full.txt`
5. Live Latency and Uptime Telemetry: `https://xanguard.tech/speed/`
6. Upstream MCP Repo: `https://github.com/xanguard-tech/xanguard-mcp-server`
