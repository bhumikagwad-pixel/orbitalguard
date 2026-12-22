export function formatUtc(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace("T", " ").replace(/\.\d{3}Z$/, " UTC");
}

export function formatRelativeAge(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const diffHours = (Date.now() - d.getTime()) / 3600000;
  if (Math.abs(diffHours) < 1) return `${Math.round(diffHours * 60)}m`;
  if (Math.abs(diffHours) < 48) return `${diffHours.toFixed(1)}h`;
  return `${(diffHours / 24).toFixed(1)}d`;
}

export function formatPc(pc: number | null | undefined, mode: string): string {
  if (mode !== "COVARIANCE_AVAILABLE" || pc === null || pc === undefined) {
    return "Withheld (PROXY_ONLY)";
  }
  return pc.toExponential(2);
}
