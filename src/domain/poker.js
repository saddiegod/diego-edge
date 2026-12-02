export function callMath(pot, call, equity = null) {
  if (!Number.isFinite(pot) || !Number.isFinite(call) || pot < 0 || call <= 0) return null
  if (equity != null && (!Number.isFinite(equity) || equity < 0 || equity > 1)) return null
  const total = pot + call
  return { requiredEquity: call / total, ev: equity == null ? null : equity * total - call }
}
