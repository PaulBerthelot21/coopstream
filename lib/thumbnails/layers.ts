import type { ThumbnailEditorState } from "./types"

/** Background stays behind the composition; all foreground layers can be reordered. */
export function foregroundOrder(state: ThumbnailEditorState): string[] {
  const ids = ["head", "prop", ...(state.images ?? []).map(i => i.id), ...state.texts.map(t => t.id)]
  const valid = new Set(ids)
  return [...new Set([...(state.layerOrder ?? []).filter(id => valid.has(id)), ...ids])]
}

export function selectedLayer(state: ThumbnailEditorState, id: string | null) {
  if (!id) return undefined
  if (id === "background" || id === "head" || id === "prop") return state.layers[id]
  return state.images?.find(i => i.id === id) ?? state.texts.find(t => t.id === id)
}
