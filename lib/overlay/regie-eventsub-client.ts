export const REGIE_EVENTSUB_WS = "wss://eventsub.wss.twitch.tv/ws"

export type EventSubSocket = {
  close: () => void
  onopen: ((ev?: unknown) => void) | null
  onmessage: ((ev: { data: unknown }) => void) | null
  onerror: ((ev?: unknown) => void) | null
  onclose: ((ev?: unknown) => void) | null
}

export type EventSubMessage = {
  metadata?: {
    message_id?: string
    message_type?: string
    message_timestamp?: string
    subscription_type?: string
  }
  payload?: {
    session?: {
      id?: string
      keepalive_timeout_seconds?: number | null
      reconnect_url?: string | null
    }
    event?: {
      id?: string
      started_at?: string
      type?: string
      category_name?: string
      title?: string
    }
  }
}

export type RegieEventSubClientOptions = {
  connectSocket: (url: string) => EventSubSocket
  onStatus?: (status: "connecting" | "subscribed" | "reconnecting" | "error") => void
  onWelcome?: (input: {
    sessionId: string
    keepaliveTimeoutSec: number | null
    resubscribe: boolean
  }) => void
  onKeepalive?: (sessionId: string | undefined) => void
  onReconnectNotice?: (sessionId: string | undefined) => void
  onNotification?: (msg: EventSubMessage) => void
  schedule?: (fn: () => void, ms: number) => number
  cancel?: (id: number) => void
}

/**
 * Client EventSub régie : handover `reconnect_url` sans reconnexion fantôme
 * quand l’ancienne socket se ferme, et reprise si le socket en attente échoue.
 */
export function createRegieEventSubClient(opts: RegieEventSubClientOptions) {
  const schedule = opts.schedule ?? ((fn, ms) => setTimeout(fn, ms) as unknown as number)
  const cancel = opts.cancel ?? ((id) => clearTimeout(id))

  let closed = false
  let current: EventSubSocket | null = null
  let pending: EventSubSocket | null = null
  let reconnectTimer: number | null = null
  let keepaliveTimer: number | null = null
  let hasConnectedOnce = false
  let keepaliveMs = 10_000
  let generation = 0

  const report = (
    status: "connecting" | "subscribed" | "reconnecting" | "error",
  ) => {
    opts.onStatus?.(status)
  }

  const bumpKeepalive = () => {
    if (keepaliveTimer != null) cancel(keepaliveTimer)
    keepaliveTimer = schedule(() => {
      if (closed) return
      report("reconnecting")
      opts.onReconnectNotice?.(undefined)
      try {
        current?.close()
      } catch {
        // ignore
      }
    }, keepaliveMs + 2_000)
  }

  const clearReconnectTimer = () => {
    if (reconnectTimer != null) {
      cancel(reconnectTimer)
      reconnectTimer = null
    }
  }

  const scheduleReconnect = () => {
    if (closed) return
    clearReconnectTimer()
    reconnectTimer = schedule(() => {
      reconnectTimer = null
      connect()
    }, 3000)
  }

  const attach = (
    socket: EventSubSocket,
    attachOpts: { resubscribe: boolean; role: "current" | "pending" },
  ) => {
    const gen = generation
    socket.onmessage = (ev) => {
      if (closed || gen !== generation) return
      try {
        const msg = JSON.parse(String(ev.data)) as EventSubMessage
        const type = msg.metadata?.message_type
        bumpKeepalive()
        if (type === "session_welcome") {
          const sessionId = msg.payload?.session?.id
          const timeout = msg.payload?.session?.keepalive_timeout_seconds
          if (typeof timeout === "number" && timeout > 0) {
            keepaliveMs = timeout * 1000
          }
          if (!sessionId) return
          if (attachOpts.role === "pending" && pending === socket) {
            const previous = current
            current = socket
            pending = null
            attachOpts.role = "current"
            try {
              previous?.close()
            } catch {
              // ignore
            }
            report("subscribed")
            opts.onWelcome?.({
              sessionId,
              keepaliveTimeoutSec: timeout ?? null,
              resubscribe: false,
            })
            return
          }
          if (attachOpts.resubscribe) {
            opts.onWelcome?.({
              sessionId,
              keepaliveTimeoutSec: timeout ?? null,
              resubscribe: true,
            })
          }
          return
        }
        if (type === "session_keepalive") {
          opts.onKeepalive?.(msg.payload?.session?.id)
          return
        }
        if (type === "session_reconnect") {
          const url = msg.payload?.session?.reconnect_url
          report("reconnecting")
          opts.onReconnectNotice?.(msg.payload?.session?.id)
          if (url) {
            try {
              pending?.close()
            } catch {
              // ignore
            }
            pending = opts.connectSocket(url)
            attach(pending, { resubscribe: false, role: "pending" })
          }
          return
        }
        if (type === "revocation") {
          report("error")
          return
        }
        if (type !== "notification") return
        opts.onNotification?.(msg)
      } catch {
        // ignore
      }
    }
    socket.onerror = () => {
      if (closed || gen !== generation) return
      if (socket === pending) {
        report("error")
        return
      }
      report("error")
    }
    socket.onclose = () => {
      if (closed || gen !== generation) return
      if (socket === pending) {
        pending = null
        if (current) {
          report("reconnecting")
          return
        }
        report("reconnecting")
        scheduleReconnect()
        return
      }
      if (socket !== current) return
      current = null
      if (pending) {
        report("reconnecting")
        return
      }
      report("reconnecting")
      scheduleReconnect()
    }
  }

  const connect = () => {
    if (closed) return
    generation += 1
    clearReconnectTimer()
    if (!hasConnectedOnce) report("connecting")
    else {
      report("reconnecting")
      opts.onReconnectNotice?.(undefined)
    }
    hasConnectedOnce = true
    try {
      current?.close()
    } catch {
      // ignore
    }
    try {
      pending?.close()
    } catch {
      // ignore
    }
    pending = null
    current = opts.connectSocket(REGIE_EVENTSUB_WS)
    attach(current, { resubscribe: true, role: "current" })
    bumpKeepalive()
  }

  return {
    start() {
      closed = false
      connect()
    },
    stop() {
      closed = true
      generation += 1
      clearReconnectTimer()
      if (keepaliveTimer != null) cancel(keepaliveTimer)
      keepaliveTimer = null
      try {
        current?.close()
      } catch {
        // ignore
      }
      try {
        pending?.close()
      } catch {
        // ignore
      }
      current = null
      pending = null
    },
    /** Visible pour les tests. */
    debugState() {
      return {
        hasCurrent: current != null,
        hasPending: pending != null,
        closed,
      }
    },
  }
}
