#!/usr/bin/env node
/**
 * Process isolé pour la recette Régie Live V2.
 * Protocole : READY, puis une commande JSON par ligne.
 */
import { createInterface } from "node:readline"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { createServer } from "vite"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

async function main() {
  const vite = await createServer({
    configFile: false,
    root,
    resolve: { alias: { "@": root } },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
    logLevel: "error",
  })

  const engine = await vite.ssrLoadModule("/lib/regie/engine.ts")
  const journal = await vite.ssrLoadModule("/lib/regie/journal.ts")
  const store = await vite.ssrLoadModule("/lib/regie/store.ts")
  const hype = await vite.ssrLoadModule("/lib/overlay/hype-mode-server.ts")
  const clips = await vite.ssrLoadModule("/lib/overlay/clips-server.ts")
  const wheel = await vite.ssrLoadModule("/lib/overlay/wheel-spin-server.ts")
  const heartbeat = await vite.ssrLoadModule("/lib/overlay/heartbeat-server.ts")
  const gsi = await vite.ssrLoadModule("/lib/gsi/store.ts")
  const testEvents = await vite.ssrLoadModule("/lib/overlay/test-events-server.ts")

  process.stdout.write("READY\n")

  const lines = createInterface({ input: process.stdin })
  for await (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const command = JSON.parse(trimmed)
    let result = { ok: true }
    const now = Number(command.now) || Date.now()
    try {
    if (command.op === "online") {
      result = {
        session: await engine.applyStreamOnline(
          command.key,
          {
            twitchStreamId: command.twitchStreamId,
            startedAt: Number(command.startedAt),
            category: command.category ?? null,
            title: command.title ?? null,
            messageId: command.messageId ?? null,
            eventAt: command.eventAt != null ? Number(command.eventAt) : now,
          },
          now,
        ),
      }
    } else if (command.op === "offline") {
      await engine.applyStreamOffline(command.key, now, {
        messageId: command.messageId ?? null,
        eventAt: command.eventAt != null ? Number(command.eventAt) : now,
      })
    } else if (command.op === "simulate") {
      try {
        result = {
          session: await engine.startSimulation(
            command.key,
            { category: command.category ?? "Sim" },
            now,
          ),
        }
      } catch (error) {
        result = { ok: false, error: error instanceof Error ? error.message : "simulate" }
      }
    } else if (command.op === "stopSim") {
      await engine.stopSimulation(command.key, now)
    } else if (command.op === "schedule") {
      result = {
        template: await engine.scheduleEvent(
          command.key,
          {
            templateId: command.templateId,
            offsetMs: Number(command.offsetMs) || 0,
            title: command.title ?? "Toast",
            durationMs: Number(command.durationMs) || 4000,
            toastType: command.toastType ?? "info",
          },
          now,
        ),
      }
    } else if (command.op === "pending") {
      result = { toast: await engine.getPendingToast(command.key, now) }
    } else if (command.op === "ack") {
      result = await engine.ackToast(command.key, command.eventId, now)
    } else if (command.op === "tick") {
      await engine.tickRoom(command.key, now, {
        reconcile: command.reconcile !== false,
        forceHelix: Boolean(command.forceHelix),
      })
    } else if (command.op === "reconnect") {
      await engine.setEventSubStatus(command.key, "reconnecting", now)
      await engine.reconcileWithHelix(command.key, now, { force: true })
    } else if (command.op === "snapshot") {
      result = { snapshot: await engine.getRegieSnapshot(command.key, now) }
    } else if (command.op === "liveSessions") {
      result = { sessions: await store.listLiveSessions(command.key) }
    } else if (command.op === "marker") {
      result = {
        marker: await engine.addManualMarker(
          command.key,
          { text: command.text ?? "Marqueur", id: command.id },
          now,
        ),
      }
    } else if (command.op === "exportJournal") {
      result = { journal: await journal.exportLiveJournal(command.key) }
    } else if (command.op === "setHype") {
      await hype.setHypeMode(command.key, {
        enabled: Boolean(command.enabled),
        at: Number(command.at) || now,
      })
      result = { state: await hype.getHypeMode(command.key) }
    } else if (command.op === "getHype") {
      result = { state: await hype.getHypeMode(command.key) }
    } else if (command.op === "pushClip") {
      result = {
        items: await clips.pushClipItem(command.key, {
          id: command.id,
          url: command.url ?? "https://example.com/clip.png",
          caption: command.caption ?? "clip",
          from: "recipe",
          at: Number(command.at) || now,
        }),
      }
    } else if (command.op === "listClips") {
      result = { items: await clips.listClipItems(command.key) }
    } else if (command.op === "setWheel") {
      await wheel.setWheelSpinEvent(command.key, {
        id: command.id,
        at: Number(command.at) || now,
      })
      result = { event: await wheel.getWheelSpinEvent(command.key) }
    } else if (command.op === "getWheel") {
      result = { event: await wheel.getWheelSpinEvent(command.key) }
    } else if (command.op === "heartbeat") {
      await heartbeat.recordHeartbeat(command.key, command.overlay ?? "/overlay")
      result = { status: await heartbeat.getHeartbeatStatus(command.key, now) }
    } else if (command.op === "getHeartbeat") {
      result = { status: await heartbeat.getHeartbeatStatus(command.key, now) }
    } else if (command.op === "setGsi") {
      await gsi.setCs2Snapshot(command.key, {
        at: Number(command.at) || now,
        round: command.round ?? 1,
        scoreCt: command.scoreCt ?? 0,
        scoreT: command.scoreT ?? 0,
      })
      result = { snapshot: await gsi.getCs2Snapshot(command.key) }
    } else if (command.op === "getGsi") {
      result = { snapshot: await gsi.getCs2Snapshot(command.key) }
    } else if (command.op === "setTest") {
      await testEvents.setOverlayTestEvent(command.key, {
        id: command.id,
        kind: command.kind ?? "follow",
        displayName: "Coop",
        at: Number(command.at) || now,
      })
      result = { event: await testEvents.getOverlayTestEvent(command.key) }
    } else if (command.op === "getTest") {
      result = { event: await testEvents.getOverlayTestEvent(command.key) }
    } else if (command.op === "failAfterDedupe") {
      store.setRegieFailAfterDedupe(true)
    } else {
      throw new Error(`op inconnue: ${command.op}`)
    }
    } catch (error) {
      result = {
        ok: false,
        error: error instanceof Error ? error.message : "worker",
      }
    }
    process.stdout.write(`${JSON.stringify(result)}\n`)
  }

  await vite.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
