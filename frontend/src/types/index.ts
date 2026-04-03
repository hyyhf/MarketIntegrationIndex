// Province types
export interface Province {
    id: number;
    name: string;
    code: string | null;
    longitude: number;
    latitude: number;
}

export interface ProvinceDetail extends Province {
    avg_gdp: number | null;
    latest_mi: number | null;
    risk_level: string | null;
}

// Assessment types
export interface AssessmentResult {
    id: number;
    province_id: number;
    province_name: string;
    year: number;
    lambda_param: number;
    mi_index: number;
    seg_index: number;
    risk_level: 'high' | 'medium' | 'low';
    calculated_at: string;
}

export interface AssessmentSummary {
    year: number;
    total_provinces: number;
    avg_mi_index: number;
    high_risk_count: number;
    medium_risk_count: number;
    low_risk_count: number;
}

export interface AssessmentListResponse {
    results: AssessmentResult[];
    summary: AssessmentSummary;
}

export interface CalculateResponse {
    success: boolean;
    message: string;
    calculated_count: number;
    time_elapsed: number;
}

export interface AvailableYears {
    available_years: number[];
    calculated_years: number[];
}

// Alert types
export interface Alert {
    province_id: number;
    province_name: string;
    year: number;
    mi_index: number;
    seg_index: number;
    risk_level: 'high' | 'medium' | 'low';
    calculated_at: string;
    trend?: 'up' | 'down' | 'stable';
}

export interface AlertListResponse {
    alerts: Alert[];
    total: number;
    high_count: number;
    medium_count: number;
}

export interface AlertStatistics {
    year: number;
    high_risk_provinces: string[];
    medium_risk_provinces: string[];
    low_risk_provinces: string[];
    high_count: number;
    medium_count: number;
    low_count: number;
    avg_mi: number;
    min_mi: number;
    max_mi: number;
}

// Data types
export interface PriceIndex {
    id: number;
    province_id: number;
    province_name: string;
    year: number;
    category: string;
    value: number;
}

export interface GdpData {
    id: number;
    province_id: number;
    province_name: string;
    year: number;
    value: number;
}

export interface DataStatistics {
    province_count: number;
    price_index_count: number;
    gdp_count: number;
    category_count: number;
    price_year_range: {
        min: number | null;
        max: number | null;
    };
    gdp_year_range: {
        min: number | null;
        max: number | null;
    };
}

// Config types
export interface SystemParameters {
    lambda_param: number;
    high_threshold: number;
    medium_threshold: number;
    commodity_categories: string[];
}

// Matrix types
export interface WeightMatrix {
    provinces: string[];
    matrix: number[][];
    matrix_type: 'geo' | 'eco';
}

// Map data type for visualization
export interface MapDataItem {
    name: string;
    value: number;
    riskLevel: 'high' | 'medium' | 'low';
}

// Trend data type
export interface TrendDataItem {
    year: number;
    mi_index: number;
    seg_index: number;
    risk_level: string;
    trend: string;
}
