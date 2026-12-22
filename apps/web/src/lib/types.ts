export const ADVISORY_NOTICE =
  "Advisory screening output only; not certified for operational collision avoidance.";

export interface PrioritisationWeights {
  miss_distance: number;
  relative_velocity: number;
  element_age: number;
  propagation_horizon: number;
  covariance_missing: number;
  asset_criticality: number;
}

export interface DataSourceOut {
  id: string;
  source_type: string;
  source_name: string;
  format: string;
  sha256_hash: string;
  retrieved_at: string;
  accepted_count: number;
  rejected_count: number;
  rejection_report: Array<{
    line_number: number;
    raw_identifier?: string | null;
    reason: string;
    raw_snippet?: string | null;
  }>;
  status: string;
  covariance_count: number;
  newest_epoch_utc: string | null;
  oldest_epoch_utc: string | null;
  stale_object_count: number;
  advisory_notice: string;
}

export interface OrbitalObjectOut {
  id: string;
  norad_id: number;
  name: string;
  intl_designator: string;
  object_type: string;
  country_code: string | null;
  latest_epoch_utc: string | null;
  apogee_km: number | null;
  perigee_km: number | null;
  inclination_deg: number | null;
  bstar: number | null;
  is_stale: boolean;
}

export interface WatchlistOut {
  id: string;
  name: string;
  description: string;
  norad_ids: number[];
  weight_profile: PrioritisationWeights;
  created_at: string;
  advisory_notice: string;
}

export interface RunOut {
  id: string;
  source_id: string;
  source_name: string | null;
  watchlist_id: string | null;
  status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | string;
  stage: string;
  start_time_utc: string;
  end_time_utc: string;
  step_seconds: number;
  threshold_km: number;
  config_json: Record<string, unknown>;
  runtime_ms: number | null;
  software_version: string;
  error_message: string | null;
  created_at: string;
  object_count: number;
  event_count: number;
  uncertainty_mode_coverage: number;
  explanation_coverage: number;
  proxy_only_count: number;
  covariance_available_count: number;
  failed_object_count: number;
  advisory_notice: string;
}

export interface FactorContribution {
  factor_name: string;
  raw_value: number | boolean | string;
  normalized_value: number;
  weight: number;
  contribution_points: number;
}

export interface QualityFlags {
  stale_data_flag: boolean;
  drag_sensitivity_flag: boolean;
  covariance_available: boolean;
  covariance_rejected_reason?: string | null;
  watchlist_hit: boolean;
}

export interface ConjunctionEventSummaryOut {
  id: string;
  run_id: string;
  event_key: string;
  object_a_norad_id: number;
  object_b_norad_id: number;
  object_a_name: string;
  object_b_name: string;
  object_a_type: string;
  object_b_type: string;
  tca_utc: string;
  miss_distance_km: number;
  relative_velocity_km_s: number;
  ric_miss_json: {
    radial_km: number;
    in_track_km: number;
    cross_track_km: number;
  };
  uncertainty_mode: "PROXY_ONLY" | "COVARIANCE_AVAILABLE" | string;
  formal_pc: number | null;
  proxy_uncertainty_index: number;
  max_element_age_hours: number;
  propagation_horizon_hours: number;
  quality_flags: QualityFlags;
  priority_score: number;
  priority_rank: number;
  explanation_text: string;
  baseline_ranks: Record<string, number>;
}

export interface ConjunctionEventDetailOut {
  event: ConjunctionEventSummaryOut;
  element_a_epoch_utc: string;
  element_b_epoch_utc: string;
  element_age_hours_a: number;
  element_age_hours_b: number;
  caveat: string;
  factor_breakdown: FactorContribution[];
  state_json: {
    position_a_km: number[];
    velocity_a_km_s: number[];
    position_b_km: number[];
    velocity_b_km_s: number[];
    coarse_hits: number;
  };
  baseline_ranks: Record<string, number>;
  advisory_notice: string;
}

export interface GeodeticPoint {
  lat_deg: number;
  lon_deg: number;
  alt_km: number;
  country_name: string | null;
  region_label: string;
  nearest_country: string | null;
  nearest_country_km: number | null;
}

export interface EventGeometryOut {
  event_id: string;
  tca_utc: string;
  object_a_norad_id: number;
  object_b_norad_id: number;
  tca_position_a_km: number[];
  tca_position_b_km: number[];
  tca_geodetic: GeodeticPoint;
  gmst_rad_at_tca: number;
  surface_nadir_a_km: number[];
  separation_series: Array<{
    timestamp_utc: string;
    offset_seconds: number;
    distance_km: number;
    relative_velocity_km_s: number;
  }>;
  window_gmst_rad: number[];
  window_geodetic_a: GeodeticPoint[];
  window_trajectory_a_km: number[][];
  window_trajectory_b_km: number[][];
  orbit_path_a_km: number[][];
  orbit_path_b_km: number[][];
  advisory_notice: string;
}

export interface BenchmarkOut {
  baseline_name: string;
  spearman_vs_proposed: number | null;
  spearman_p_value: number | null;
  top_k_overlap: Record<string, number>;
  top_k_stale_promoted: Record<string, number>;
  top_k_high_uncertainty_promoted: Record<string, number>;
  rank_map: Record<string, number>;
}

export interface RankShiftRow {
  event_id: string;
  event_key: string;
  pair: string;
  miss_distance_km: number;
  priority_score: number;
  uncertainty_mode: string;
  stale_data_flag: boolean;
  distance_only_rank: number;
  rule_based_rank: number;
  proposed_rank: number;
  delta_vs_distance: number;
}

export interface RunBenchmarksResponse {
  run_id: string;
  benchmarks: BenchmarkOut[];
  rank_shifts: RankShiftRow[];
  advisory_notice: string;
}

export interface AlertRuleOut {
  id: string;
  name: string;
  watchlist_id: string | null;
  min_priority_score: number;
  max_miss_distance_km: number;
  trigger_on_stale: boolean;
  webhook_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AlertDeliveryOut {
  id: string;
  rule_id: string;
  rule_name: string;
  event_id: string;
  status: string;
  http_status: number | null;
  triggered_at: string;
  payload_json: Record<string, unknown>;
}
