#!/usr/bin/env node
/**
 * Process isolé : un client Prisma, les stores live réels (pas de faux Prisma).
 * Protocole ligne à ligne : READY, puis une commande JSON par ligne, un résultat JSON par ligne.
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

  const hype = await vite.ssrLoadModule("/lib/overlay/hype-mode-server.ts")
  const wheel = await vite.ssrLoadModule("/lib/overlay/wheel-spin-server.ts")
  const testEvents = await vite.ssrLoadModule("/lib/overlay/test-events-server.ts")

  process.stdout.write("READY\n")

  const lines = createInterface({ input: process.stdin })
  for await (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const command = JSON.parse(trimmed)
    let result = { ok: true }
    if (command.op === "setHype") {
      await hype.setHypeMode(command.key, {
        enabled: Boolean(command.enabled),
        at: Number(command.at),
      })
    } else if (command.op === "getHype") {
      result = { state: await hype.getHypeMode(command.key) }
    } else if (command.op === "setWheel") {
      await wheel.setWheelSpinEvent(command.key, {
        id: String(command.id),
        at: Number(command.at),
      })
    } else if (command.op === "getWheel") {
      result = { event: await wheel.getWheelSpinEvent(command.key) }
    } else if (command.op === "setTest") {
      await testEvents.setOverlayTestEvent(command.key, {
        id: String(command.id),
        kind: command.kind ?? "follow",
        displayName: command.displayName ?? "Coop",
        at: Number(command.at),
      })
    } else if (command.op === "getTest") {
      result = { event: await testEvents.getOverlayTestEvent(command.key) }
    } else {
      throw new Error(`op inconnue: ${command.op}`)
    }
    process.stdout.write(`${JSON.stringify(result)}\n`)
  }

  await vite.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
