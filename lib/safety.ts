export function isPromptSafe(s: string) {
  const banned = /(gore|dismember|bloodbath|grotesque|mutilat|snuff|decapitat)/i
  return !banned.test(s)
}
