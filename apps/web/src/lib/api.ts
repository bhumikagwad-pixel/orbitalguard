import { getSupabaseClient } from "./supabase";
import type {
  AlertDeliveryOut,
  AlertRuleOut,
  ConjunctionEventDetailOut,
  ConjunctionEventSummaryOut,
  DataSourceOut,
  EventGeometryOut,
  OrbitalObjectOut,
  PrioritisationWeights,
  RunBenchmarksResponse,
  RunOut,
  WatchlistOut,
} from "./types";

const rawApiBase = process.env.NEXT_PUBLIC_API_BASE_URL;
export const API_BASE_URL =
  rawApiBase === "same-origin"
    ? ""
    : typeof window !== "undefined" &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1" &&
        (!rawApiBase || rawApiBase.includes("localhost") || rawApiBase.includes("127.0.0.1"))
      ? ""
      : rawApiBase || "http://localhost:8000";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const authHeaders: Record<string, string> = {};
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data } = await sb.auth.getSession();
      if (data.session?.access_token) {
        authHeaders.Authorization = `Bearer ${data.session.access_token}`;
      }
    } catch {
      // Proceed anonymously if session fetch fails
    }
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...authHeaders,
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed (${res.status})`);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export const api = {
  healthz: () =>
    apiFetch<{ status: string; database: string; redis: string; software_version: string }>(
      "/healthz"
    ),

  listSources: () =>
    apiFetch<{ items: DataSourceOut[]; total: number }>("/api/v1/catalog/sources"),

  ingestCelestrak: (group: string, limit?: number) =>
    apiFetch<{ job_id: string; source_id: string; status: string }>(
      "/api/v1/catalog/ingest/celestrak",
      {
        method: "POST",
        body: JSON.stringify({ group, limit: limit ?? 250 }),
      }
    ),

  uploadCatalog: (file: File, covarianceFile?: File | null, sourceName?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (covarianceFile) {
      form.append("covariance_file", covarianceFile);
    }
    if (sourceName) {
      form.append("source_name", sourceName);
    }
    return apiFetch<DataSourceOut>("/api/v1/catalog/ingest/upload", {
      method: "POST",
      body: form,
    });
  },

  listObjects: (params: {
    search?: string;
    object_type?: string;
    source_id?: string;
    stale_only?: boolean;
    limit?: number;
    offset?: number;
  }) => {
    const q = new URLSearchParams();
    if (params.search) q.set("search", params.search);
    if (params.object_type) q.set("object_type", params.object_type);
    if (params.source_id) q.set("source_id", params.source_id);
    if (params.stale_only) q.set("stale_only", "true");
    q.set("limit", String(params.limit ?? 50));
    q.set("offset", String(params.offset ?? 0));
    return apiFetch<{ items: OrbitalObjectOut[]; total: number; limit: number; offset: number }>(
      `/api/v1/catalog/objects?${q.toString()}`
    );
  },

  listWatchlists: () =>
    apiFetch<{ items: WatchlistOut[]; total: number }>("/api/v1/watchlists"),

  createWatchlist: (payload: {
    name: string;
    description: string;
    norad_ids: number[];
    weight_profile?: PrioritisationWeights;
  }) =>
    apiFetch<WatchlistOut>("/api/v1/watchlists", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listRuns: () => apiFetch<{ items: RunOut[]; total: number }>("/api/v1/runs"),

  getRun: (runId: string) => apiFetch<RunOut>(`/api/v1/runs/${runId}`),

  createRun: (payload: {
    source_id: string;
    watchlist_id?: string | null;
    start_time_utc?: string | null;
    horizon_hours: number;
    step_seconds: number;
    threshold_km: number;
    stale_threshold_hours?: number;
    watchlist_only?: boolean;
    weights?: PrioritisationWeights;
  }) =>
    apiFetch<{ run_id: string; status: string; stage: string }>("/api/v1/runs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  replayRun: (runId: string, weights?: PrioritisationWeights) =>
    apiFetch<{ run_id: string; status: string; stage: string }>(
      `/api/v1/runs/${runId}/replay`,
      {
        method: "POST",
        body: JSON.stringify(weights ? { weights } : {}),
      }
    ),

  listRunEvents: (
    runId: string,
    params: {
      min_priority?: number;
      max_miss_km?: number;
      uncertainty_mode?: string;
      norad_id?: number;
      stale_only?: boolean;
      sort_by?: string;
      limit?: number;
      offset?: number;
    } = {}
  ) => {
    const q = new URLSearchParams();
    if (params.min_priority !== undefined) q.set("min_priority", String(params.min_priority));
    if (params.max_miss_km !== undefined) q.set("max_miss_km", String(params.max_miss_km));
    if (params.uncertainty_mode) q.set("uncertainty_mode", params.uncertainty_mode);
    if (params.norad_id) q.set("norad_id", String(params.norad_id));
    if (params.stale_only) q.set("stale_only", "true");
    if (params.sort_by) q.set("sort_by", params.sort_by);
    q.set("limit", String(params.limit ?? 100));
    q.set("offset", String(params.offset ?? 0));
    return apiFetch<{
      items: ConjunctionEventSummaryOut[];
      total: number;
      limit: number;
      offset: number;
    }>(`/api/v1/runs/${runId}/events?${q.toString()}`);
  },

  getEventDetail: (eventId: string) =>
    apiFetch<ConjunctionEventDetailOut>(`/api/v1/events/${eventId}`),

  getEventGeometry: (eventId: string) =>
    apiFetch<EventGeometryOut>(`/api/v1/events/${eventId}/geometry`),

  getRunBenchmarks: (runId: string) =>
    apiFetch<RunBenchmarksResponse>(`/api/v1/runs/${runId}/benchmarks`),

  exportUrl: (runId: string, format: "csv" | "json") =>
    `${API_BASE_URL}/api/v1/runs/${runId}/export?format=${format}`,

  listAlertRules: () =>
    apiFetch<{ items: AlertRuleOut[]; total: number }>("/api/v1/alert-rules"),

  createAlertRule: (payload: {
    name: string;
    watchlist_id?: string | null;
    min_priority_score: number;
    max_miss_distance_km: number;
    trigger_on_stale: boolean;
    webhook_url?: string | null;
  }) =>
    apiFetch<AlertRuleOut>("/api/v1/alert-rules", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listAlerts: () =>
    apiFetch<{ items: AlertDeliveryOut[]; total: number }>("/api/v1/alerts"),

  generateRunBrief: (runId: string) =>
    apiFetch<{ run_id: string; model: string; brief: string; advisory_notice: string }>(
      `/api/v1/runs/${runId}/brief`,
      { method: "POST" }
    ),

  askEventCopilot: (eventId: string, question: string) =>
    apiFetch<{
      event_id: string;
      model: string;
      question: string;
      answer: string;
      advisory_notice: string;
    }>(`/api/v1/events/${eventId}/ask`, {
      method: "POST",
      body: JSON.stringify({ question }),
    }),
};

export interface RunProgressFrame {
  run_id: string;
  stage: string;
  status: string;
  runtime_ms?: number | null;
  error_message?: string | null;
}

export function subscribeRunStream(
  runId: string,
  onFrame: (frame: RunProgressFrame) => void,
  onError?: () => void
): () => void {
  const source = new EventSource(`${API_BASE_URL}/api/v1/runs/${runId}/stream`);
  source.onmessage = (evt) => {
    try {
      const parsed = JSON.parse(evt.data) as RunProgressFrame;
      onFrame(parsed);
      if (parsed.status === "COMPLETED" || parsed.status === "FAILED" || parsed.status === "NOT_FOUND") {
        source.close();
      }
    } catch {
      // Ignore malformed SSE keepalive frames
    }
  };
  source.onerror = () => {
    onError?.();
    source.close();
  };
  return () => source.close();
}
