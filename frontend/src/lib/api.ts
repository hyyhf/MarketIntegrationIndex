import axios from 'axios';

const api = axios.create({
    baseURL: '/api/v1',
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor
api.interceptors.request.use(
    (config) => {
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor
api.interceptors.response.use(
    (response) => {
        return response.data;
    },
    (error) => {
        console.error('API Error:', error);
        return Promise.reject(error);
    }
);

// Province APIs
export const provinceApi = {
    getAll: () => api.get('/provinces'),
    getDetail: (id: number) => api.get(`/provinces/${id}`),
    getAssessments: (id: number) => api.get(`/provinces/${id}/assessments`),
};

// Assessment APIs
export const assessmentApi = {
    getAll: (params?: { year?: number; province_id?: number; lambda_param?: number }) =>
        api.get('/assessments', { params }),
    getByYear: (year: number) => api.get(`/assessments/year/${year}`),
    getByYearRange: (yearStart: number, yearEnd: number) =>
        api.get('/assessments/year-range', { params: { year_start: yearStart, year_end: yearEnd } }),
    calculate: (data: { year?: number; lambda_param?: number }) =>
        api.post('/assessments/calculate', data),
    calculatePreview: (data: { year?: number; lambda_param?: number }) =>
        api.post('/assessments/calculate-preview', data),
    getAvailableYears: () => api.get('/assessments/available-years'),
    getGeoMatrix: () => api.get('/assessments/matrix/geo'),
    getEcoMatrix: (yearStart?: number, yearEnd?: number) =>
        api.get('/assessments/matrix/eco', { params: { year_start: yearStart, year_end: yearEnd } }),
};

// Alert APIs
export const alertApi = {
    getAlerts: (year: number, riskLevel?: string) =>
        api.get('/alerts', { params: { year, risk_level: riskLevel } }),
    getStatistics: (year: number) => api.get(`/alerts/statistics/${year}`),
    getTrend: (provinceId: number) => api.get(`/alerts/trend/${provinceId}`),
    compareYears: (year1: number, year2: number) =>
        api.get('/alerts/comparison', { params: { year1, year2 } }),
};

// Data APIs
export const dataApi = {
    getPriceIndices: (params?: {
        province_id?: number;
        category?: string;
        year?: number;
        page?: number;
        page_size?: number;
    }) => api.get('/data/price-indices', { params }),
    getCategories: () => api.get('/data/price-indices/categories'),
    getGdp: (params?: { province_id?: number; year?: number }) =>
        api.get('/data/gdp', { params }),
    getStatistics: () => api.get('/data/statistics'),
    importData: () => api.post('/data/import'),
    clearData: () => api.delete('/data/clear'),
    getPivot: (category: string) => api.get(`/data/pivot/price-indices`, { params: { category } }),
};

// Config APIs
export const configApi = {
    getParameters: () => api.get('/config/parameters'),
    updateParameters: (data: {
        lambda_param?: number;
        high_threshold?: number;
        medium_threshold?: number;
    }) => api.put('/config/parameters', data),
    getDefaults: () => api.get('/config/defaults'),
};

// AI Agent APIs
export const aiAgentApi = {
    analyze: (query: string, year?: number) =>
        fetch('/api/v1/ai-agent/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query, year }),
        }),
};

export default api;
