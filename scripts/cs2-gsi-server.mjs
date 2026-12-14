#!/usr/bin/env node
/**
 * Mini serveur Game State Integration CS2.
 * CS2 POST -> http://127.0.0.1:3001
 * puis forward vers Next /api/gsi/ingest
 *
 * Clé room : `GSI_COOPSTREAM_KEY` (header x-coopstream-key) ou `auth.token` du cfg CS2.
 *
 * Config CS2 (cfg/gamestate_integration_coopstream.cfg) :
 *   "CoopStream GSI"
 *   {
 *     "uri" "http://127.0.0.1:3001"
 *     "timeout" "5.0"
 *     "buffer"  "0.1"
 *     "throttle" "0.1"
 *     "heartbeat" "10.0"
 *     "data"
 *     {
 *       "provider"            "1"
 *       "map"                 "1"
 *       "round"               "1"
 *       "player_id"           "1"
 *       "player_state"        "1"
 *       "player_match_stats"  "1"
 *     }
 *   }
 */
import http from "node:http"

const PORT = Number(process.env.GSI_PORT || 3001)
const NEXT_INGEST =
  process.env.GSI_NEXT_INGEST || "http://127.0.0.1:3000/api/gsi/ingest"
const COOPSTREAM_KEY = (process.env.GSI_COOPSTREAM_KEY || "").trim()

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" })
    res.end(JSON.stringify({ ok: true }))
    return
  }

  if (req.method !== "POST") {
    res.writeHead(405)
    res.end()
    return
  }

  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks)

  try {
    await fetch(NEXT_INGEST, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(COOPSTREAM_KEY ? { "x-coopstream-key": COOPSTREAM_KEY } : {}),
      },
      body: raw.length ? raw : Buffer.from("{}"),
    })
  } catch (error) {
    console.error("[gsi] forward failed:", error instanceof Error ? error.message : error)
  }

  res.writeHead(200, { "Content-Type": "text/plain" })
  res.end("ok")
})

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[gsi] listening on http://127.0.0.1:${PORT}`)
  console.log(`[gsi] forwarding to ${NEXT_INGEST}`)
})
