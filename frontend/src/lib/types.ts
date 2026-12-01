export type Role = "admin" | "investor";
export type HealthStatus = "excellent" | "good" | "fair" | "poor";
export type TreeStatus =
  | "seedling"
  | "growing"
  | "inoculated"
  | "harvest-ready"
  | "harvested"
  | "dead";

export interface PlotSummary {
  id: string;
  name: string;
  location_name: string;
  area_sqm: number;
  planting_date: string;
  age_years?: number;
  public_token?: string;
}

export interface GrowthRecord {
  id: string;
  tree_id: string;
  measured_at: string;
  height_cm: number;
  diameter_cm: number;
  health_status: HealthStatus;
  inoculation_status: "not_inoculated" | "inoculated";
  inoculation_date?: string | null;
  inoculation_method?: string | null;
  notes?: string | null;
  photos?: Photo[];
}

export interface Photo {
  id: string;
  record_id: string;
  tree_id?: string;
  storage_path: string;
  caption?: string | null;
  signed_url?: string;
  taken_at?: string | null;
}

export interface Tree {
  id: string;
  code: string;
  plot_id: string;
  investor_id?: string | null;
  species: string;
  planting_date: string;
  age_years?: number;
  status: TreeStatus;
  public_token?: string;
  plot?: PlotSummary;
  latest_record?: GrowthRecord | null;
  growth_records?: GrowthRecord[];
  suggestions?: Suggestion[];
}

export interface PublicPlot {
  type: "plot";
  id: string;
  name: string;
  location_name: string;
  area_sqm: number;
  planting_date: string;
  age_years: number;
  trees: Array<{
    id: string;
    code: string;
    species: string;
    planting_date: string;
    status: TreeStatus;
    latest_record: Pick<GrowthRecord, "measured_at" | "height_cm" | "diameter_cm" | "health_status"> | null;
  }>;
}

export interface Suggestion {
  code: string;
  severity: "info" | "warning" | "urgent";
  message: string;
  investor_message?: string;
}

export interface DashboardSummary {
  total_investors: number;
  total_plots: number;
  total_trees: number;
  average_growth_rate_cm_month?: number;
  recent_updates: GrowthRecord[];
  trees_needing_attention: Tree[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
