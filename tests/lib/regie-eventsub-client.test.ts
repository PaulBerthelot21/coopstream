import { describe, expect, it, vi } from "vitest"

import {
  createRegieEventSubClient,
  REGIE_EVENTSUB_WS,
  type EventSubSocket,
} from "@/lib/overlay/regie-eventsub-client"

type FakeSocket = EventSubSocket & {
  url: string
  emit: (payload: unknown) => void
  hangup: () => void
}

function fakeNetwork() {
  const sockets: FakeSocket[] = []
  const connectSocket = (url: string): EventSubSocket => {
    const socket: FakeSocket = {
      url,
      onopen: null,
      onmessage: null,
      onerror: null,
      onclose: null,
      close() {
        socket.onclose?.()
      },
      emit(payload: unknown) {
        socket.onmessage?.({ data: JSON.stringify(payload) })
      },
      hangup() {
        socket.onclose?.()
      },
    }
    sockets.push(socket)
    return socket
  }
  return { sockets, connectSocket }
}

describe("client EventSub régie", () => {
  it("la fermeture de l’ancienne socket après handover ne reconnecte pas", () => {
    vi.useFakeTimers()
    const net = fakeNetwork()
    const statuses: string[] = []
    const client = createRegieEventSubClient({
      connectSocket: net.connectSocket,
      onStatus: (status) => statuses.push(status),
      schedule: (fn, ms) => setTimeout(fn, ms) as unknown as number,
      cancel: (id) => clearTimeout(id),
    })
    client.start()
    expect(net.sockets).toHaveLength(1)
    expect(net.sockets[0]?.url).toBe(REGIE_EVENTSUB_WS)
    net.sockets[0]?.emit({
      metadata: { message_type: "session_welcome" },
      payload: { session: { id: "old", keepalive_timeout_seconds: 10 } },
    })
    net.sockets[0]?.emit({
      metadata: { message_type: "session_reconnect" },
      payload: { session: { id: "old", reconnect_url: "wss://example.test/handover" } },
    })
    expect(net.sockets).toHaveLength(2)
    net.sockets[1]?.emit({
      metadata: { message_type: "session_welcome" },
      payload: { session: { id: "new", keepalive_timeout_seconds: 10 } },
    })
    expect(net.sockets).toHaveLength(2)
    vi.advanceTimersByTime(5_000)
    expect(net.sockets).toHaveLength(2)
    expect(client.debugState().hasCurrent).toBe(true)
    expect(client.debugState().hasPending).toBe(false)
    client.stop()
    vi.useRealTimers()
  })

  it("l’échec du socket en attente ne détruit pas la connexion courante", () => {
    vi.useFakeTimers()
    const net = fakeNetwork()
    const client = createRegieEventSubClient({
      connectSocket: net.connectSocket,
      schedule: (fn, ms) => setTimeout(fn, ms) as unknown as number,
      cancel: (id) => clearTimeout(id),
    })
    client.start()
    net.sockets[0]?.emit({
      metadata: { message_type: "session_welcome" },
      payload: { session: { id: "old", keepalive_timeout_seconds: 10 } },
    })
    net.sockets[0]?.emit({
      metadata: { message_type: "session_reconnect" },
      payload: { session: { reconnect_url: "wss://example.test/handover" } },
    })
    expect(net.sockets).toHaveLength(2)
    net.sockets[1]?.hangup()
    expect(client.debugState().hasCurrent).toBe(true)
    expect(client.debugState().hasPending).toBe(false)
    vi.advanceTimersByTime(5_000)
    expect(net.sockets).toHaveLength(2)
    client.stop()
    vi.useRealTimers()
  })
})
