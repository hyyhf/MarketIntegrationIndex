import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { RiskBadge } from '@/components/dashboard/RiskBadge';
import { alertApi, assessmentApi } from '@/lib/api';
import type { Alert, AlertStatistics, AvailableYears } from '@/types';
import { Icon } from '@iconify/react';
import AIAgentPanel from '@/components/ai-agent/AIAgentPanel';
import AlertsChartView from '@/components/charts/AlertsChartView';

// 年份范围评估结果类型
interface YearRangeResult {
    results: Array<{
        id: number;
        province_id: number;
        province_name: string;
        year: number;
        mi_index: number;
        seg_index: number;
        original_risk_level: string;
        risk_level: string;
    }>;
    thresholds: {
        q25: number | null;
        q75: number | null;
    };
    summary: {
        year_start: number;
        year_end: number;
        total_count: number;
        high_risk_count: number;
        medium_risk_count: number;
        low_risk_count: number;
        avg_mi_index: number;
    };
}

export default function Alerts() {
    // 模式选择：single - 单年份，range - 年份范围
    const [mode, setMode] = useState<'single' | 'range'>('single');

    // 单年份模式状态
    const [selectedYear, setSelectedYear] = useState<number | null>(null);
    const [availableYears, setAvailableYears] = useState<number[]>([]);
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [statistics, setStatistics] = useState<AlertStatistics | null>(null);

    // 年份范围模式状态
    const [yearStart, setYearStart] = useState<number | null>(null);
    const [yearEnd, setYearEnd] = useState<number | null>(null);
    const [rangeResult, setRangeResult] = useState<YearRangeResult | null>(null);

    const [loading, setLoading] = useState(false);
    const [riskFilter, setRiskFilter] = useState<string>('all');
    const [viewMode, setViewMode] = useState<'table' | 'chart'>('table');

    // Load available years
    useEffect(() => {
        const loadYears = async () => {
            try {
                const data = await assessmentApi.getAvailableYears() as AvailableYears;
                setAvailableYears(data.calculated_years);
                if (data.calculated_years.length > 0) {
                    const maxYear = Math.max(...data.calculated_years);
                    const minYear = Math.min(...data.calculated_years);
                    setSelectedYear(maxYear);
                    setYearStart(minYear);
                    setYearEnd(maxYear);
                }
            } catch (error) {
                console.error('Failed to load years:', error);
            }
        };
        loadYears();
    }, []);

    // Load alerts for selected year (single mode)
    useEffect(() => {
        if (mode !== 'single' || !selectedYear) return;

        const loadAlerts = async () => {
            setLoading(true);
            try {
                const [alertData, statsData] = await Promise.all([
                    alertApi.getAlerts(selectedYear) as Promise<{ alerts: Alert[] }>,
                    alertApi.getStatistics(selectedYear) as Promise<AlertStatistics>,
                ]);

                setAlerts(alertData.alerts);
                setStatistics(statsData);
            } catch (error) {
                console.error('Failed to load alerts:', error);
            } finally {
                setLoading(false);
            }
        };

        loadAlerts();
    }, [selectedYear, mode]);

    // Load year range data
    const loadYearRangeData = async () => {
        if (!yearStart || !yearEnd) return;

        setLoading(true);
        try {
            const result = await assessmentApi.getByYearRange(yearStart, yearEnd);
            setRangeResult(result as YearRangeResult);
        } catch (error) {
            console.error('Failed to load year range data:', error);
        } finally {
            setLoading(false);
        }
    };

    // 当模式切换到范围模式时自动加载数据
    useEffect(() => {
        if (mode === 'range' && yearStart && yearEnd) {
            loadYearRangeData();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    // Filter alerts by risk level
    const filteredAlerts = mode === 'single'
        ? (riskFilter === 'all' ? alerts : alerts.filter(a => a.risk_level === riskFilter))
        : (rangeResult ? (riskFilter === 'all'
            ? rangeResult.results
            : rangeResult.results.filter(r => r.risk_level === riskFilter)) : []);

    // 该变量可用于未来的统计显示扩展
    const _currentTotalCount = mode === 'single'
        ? alerts.length
        : (rangeResult?.summary.total_count || 0);
    void _currentTotalCount; // 预留变量，避免未使用警告

    // 定义通用的表格数据类型
    type TableRecord = {
        id?: number;
        province_id: number;
        province_name: string;
        year?: number;
        mi_index: number;
        seg_index: number;
        risk_level: string;
        original_risk_level?: string;
        trend?: string;
        calculated_at?: string;
    };

    // Table columns
    const columns: ColumnsType<TableRecord> = [
        {
            title: '省份',
            dataIndex: 'province_name',
            key: 'province_name',
            fixed: 'left',
            width: 120,
            render: (name: string) => (
                <span className="font-bold flex items-center gap-2">
                    <Icon icon="solar:map-point-bold-duotone" className="w-4 h-4 text-muted-foreground" />
                    {name}
                </span>
            ),
        },
        ...(mode === 'range' ? [{
            title: '年份',
            dataIndex: 'year',
            key: 'year',
            width: 80,
            sorter: (a: TableRecord, b: TableRecord) => (a.year || 0) - (b.year || 0),
            render: (year: number) => (
                <span className="font-mono text-muted-foreground">{year}</span>
            ),
        }] : []),
        {
            title: mode === 'range' ? '风险等级（时间范围）' : '风险等级',
            dataIndex: 'risk_level',
            key: 'risk_level',
            width: 160,
            render: (level: 'high' | 'medium' | 'low') => (
                <RiskBadge level={level} pulse={level === 'high'} />
            ),
            filters: [
                { text: '高风险', value: 'high' },
                { text: '中风险', value: 'medium' },
                { text: '低风险', value: 'low' },
            ],
            onFilter: (value, record) => record.risk_level === value,
        },
        ...(mode === 'range' ? [{
            title: '原始风险等级',
            dataIndex: 'original_risk_level',
            key: 'original_risk_level',
            width: 140,
            render: (level: string, record: TableRecord) => {
                const changed = level !== record.risk_level;
                return (
                    <div className="flex items-center gap-2">
                        <RiskBadge level={level as 'high' | 'medium' | 'low'} />
                        {changed && (
                            <Icon
                                icon="solar:transfer-horizontal-bold-duotone"
                                className="w-4 h-4 text-primary animate-pulse"
                            />
                        )}
                    </div>
                );
            },
        }] : []),
        {
            title: 'MI指数',
            dataIndex: 'mi_index',
            key: 'mi_index',
            width: 120,
            sorter: (a, b) => a.mi_index - b.mi_index,
            render: (value: number) => (
                <span className="font-mono font-bold text-foreground">{value.toFixed(4)}</span>
            ),
        },
        {
            title: '分割度指数',
            dataIndex: 'seg_index',
            key: 'seg_index',
            width: 120,
            sorter: (a, b) => a.seg_index - b.seg_index,
            render: (value: number) => (
                <span className="font-mono text-muted-foreground">{value.toFixed(4)}</span>
            ),
        },
        ...(mode === 'single' ? [{
            title: '趋势',
            dataIndex: 'trend',
            key: 'trend',
            width: 100,
            render: (trend: string) => {
                if (trend === 'up') {
                    return <div className="flex items-center text-emerald-500 font-medium"><Icon icon="solar:graph-up-bold" className="w-5 h-5 mr-1" />上升</div>;
                } else if (trend === 'down') {
                    return <div className="flex items-center text-red-500 font-medium"><Icon icon="solar:graph-down-bold" className="w-5 h-5 mr-1" />下降</div>;
                }
                return <div className="flex items-center text-muted-foreground"><Icon icon="solar:minus-circle-bold" className="w-5 h-5 mr-1" />持平</div>;
            },
        }] : []),
        {
            title: '计算时间',
            dataIndex: 'calculated_at',
            key: 'calculated_at',
            width: 180,
            render: (time: string) => time ? <span className="text-muted-foreground text-sm flex items-center"><Icon icon="solar:clock-circle-bold-duotone" className="w-4 h-4 mr-1.5" />{new Date(time).toLocaleDateString()}</span> : '-',
        },
    ];

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-foreground to-foreground/70">
                        风险预警
                    </h2>
                    <p className="text-muted-foreground mt-2 text-lg">
                        全方位监测市场一体化风险动向
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    {/* 模式切换 */}
                    <div className="bg-card/40 p-1 rounded-xl border border-border/50 backdrop-blur-sm">
                        <Tabs value={mode} onValueChange={(v) => setMode(v as 'single' | 'range')}>
                            <TabsList className="bg-transparent p-0">
                                <TabsTrigger
                                    value="single"
                                    className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg px-3 py-1.5"
                                >
                                    <Icon icon="solar:calendar-date-bold-duotone" className="w-4 h-4 mr-1.5" />
                                    按年份
                                </TabsTrigger>
                                <TabsTrigger
                                    value="range"
                                    className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg px-3 py-1.5"
                                >
                                    <Icon icon="solar:calendar-search-bold-duotone" className="w-4 h-4 mr-1.5" />
                                    时间范围
                                </TabsTrigger>
                            </TabsList>
                        </Tabs>
                    </div>

                    {/* 单年份选择 */}
                    {mode === 'single' && (
                        <div className="bg-card/40 p-1.5 rounded-xl border border-border/50 backdrop-blur-sm">
                            <Select
                                value={selectedYear?.toString() || ''}
                                onValueChange={(v) => setSelectedYear(Number(v))}
                            >
                                <SelectTrigger className="w-[140px] border-none bg-transparent hover:bg-muted/50 focus:ring-0">
                                    <Icon icon="solar:calendar-date-bold-duotone" className="w-4 h-4 mr-2 text-primary" />
                                    <SelectValue placeholder="选择年份" />
                                </SelectTrigger>
                                <SelectContent>
                                    {availableYears.map((year) => (
                                        <SelectItem key={year} value={year.toString()}>
                                            {year} 年
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    {/* 年份范围选择 */}
                    {mode === 'range' && (
                        <div className="flex items-center gap-2 bg-card/40 p-1.5 rounded-xl border border-border/50 backdrop-blur-sm">
                            <Select
                                value={yearStart?.toString() || ''}
                                onValueChange={(v) => setYearStart(Number(v))}
                            >
                                <SelectTrigger className="w-[100px] border-none bg-transparent hover:bg-muted/50 focus:ring-0">
                                    <SelectValue placeholder="起始" />
                                </SelectTrigger>
                                <SelectContent>
                                    {availableYears.map((year) => (
                                        <SelectItem key={year} value={year.toString()}>
                                            {year}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <span className="text-muted-foreground">~</span>
                            <Select
                                value={yearEnd?.toString() || ''}
                                onValueChange={(v) => setYearEnd(Number(v))}
                            >
                                <SelectTrigger className="w-[100px] border-none bg-transparent hover:bg-muted/50 focus:ring-0">
                                    <SelectValue placeholder="结束" />
                                </SelectTrigger>
                                <SelectContent>
                                    {availableYears.map((year) => (
                                        <SelectItem key={year} value={year.toString()}>
                                            {year}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button
                                onClick={loadYearRangeData}
                                disabled={loading || !yearStart || !yearEnd}
                                size="sm"
                                className="gap-1.5"
                            >
                                <Icon icon={loading ? "svg-spinners:3-dots-fade" : "solar:magnifer-bold"} className="w-4 h-4" />
                                查询
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            {/* 范围模式下显示分位数信息 */}
            {mode === 'range' && rangeResult?.thresholds && (
                <Card className="bg-gradient-to-r from-primary/5 to-transparent border-primary/20">
                    <CardContent className="py-4">
                        <div className="flex items-center gap-6">
                            <div className="flex items-center gap-2">
                                <Icon icon="solar:chart-square-bold-duotone" className="w-5 h-5 text-primary" />
                                <span className="text-sm font-medium">动态分位数阈值</span>
                            </div>
                            <div className="flex items-center gap-4 text-sm">
                                <span className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                    Q25 (高风险): <strong className="text-red-500">{rangeResult.thresholds.q25?.toFixed(4) || '-'}</strong>
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                    Q75 (低风险): <strong className="text-emerald-500">{rangeResult.thresholds.q75?.toFixed(4) || '-'}</strong>
                                </span>
                            </div>
                            <div className="ml-auto text-xs text-muted-foreground">
                                数据范围: {rangeResult.summary.year_start} - {rangeResult.summary.year_end} 年
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Statistics Cards */}
            {statistics && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    <Card className="bg-gradient-to-br from-red-50/50 to-transparent dark:from-red-950/20 shadow-lg shadow-red-500/5">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div className="space-y-1">
                                    <p className="text-sm font-medium text-red-600/80 dark:text-red-400/80">高风险省份</p>
                                    <p className="text-4xl font-bold text-red-500">{statistics.high_count}</p>
                                </div>
                                <div className="p-3 bg-red-100 dark:bg-red-500/20 rounded-xl">
                                    <Icon icon="solar:shield-warning-bold-duotone" className="w-8 h-8 text-red-500" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-amber-50/50 to-transparent dark:from-amber-950/20 shadow-lg shadow-amber-500/5">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div className="space-y-1">
                                    <p className="text-sm font-medium text-amber-600/80 dark:text-amber-400/80">中风险省份</p>
                                    <p className="text-4xl font-bold text-amber-500">{statistics.medium_count}</p>
                                </div>
                                <div className="p-3 bg-amber-100 dark:bg-amber-500/20 rounded-xl">
                                    <Icon icon="solar:shield-minus-bold-duotone" className="w-8 h-8 text-amber-500" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-emerald-50/50 to-transparent dark:from-emerald-950/20 shadow-lg shadow-emerald-500/5">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div className="space-y-1">
                                    <p className="text-sm font-medium text-emerald-600/80 dark:text-emerald-400/80">低风险省份</p>
                                    <p className="text-4xl font-bold text-emerald-500">{statistics.low_count}</p>
                                </div>
                                <div className="p-3 bg-emerald-100 dark:bg-emerald-500/20 rounded-xl">
                                    <Icon icon="solar:shield-check-bold-duotone" className="w-8 h-8 text-emerald-500" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-primary/10 to-transparent shadow-lg shadow-primary/5">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div className="space-y-1">
                                    <p className="text-sm font-medium text-muted-foreground">平均MI指数</p>
                                    <p className="text-4xl font-bold text-foreground font-mono">{statistics.avg_mi?.toFixed(2) || '-'}</p>
                                </div>
                                <div className="flex flex-col items-end text-xs text-muted-foreground font-mono space-y-1">
                                    <span className="flex items-center gap-1"><Icon icon="solar:arrow-down-bold" className="w-3 h-3 text-red-500" />Min: {statistics.min_mi?.toFixed(2) || '-'}</span>
                                    <span className="flex items-center gap-1"><Icon icon="solar:arrow-up-bold" className="w-3 h-3 text-emerald-500" />Max: {statistics.max_mi?.toFixed(2) || '-'}</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Alert Tabs & Table/Chart */}
            <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                    <Tabs value={riskFilter} onValueChange={setRiskFilter} className="flex-1">
                        <TabsList className="bg-muted/50 backdrop-blur-sm p-1 rounded-xl">
                            <TabsTrigger value="all" className="rounded-lg">
                                全部 <span className="ml-2 text-xs bg-muted-foreground/20 px-1.5 py-0.5 rounded-full">{alerts.length}</span>
                            </TabsTrigger>
                            <TabsTrigger value="high" className="rounded-lg data-[state=active]:text-red-500">
                                高风险 <span className="ml-2 text-xs bg-red-500/10 text-red-500 px-1.5 py-0.5 rounded-full">{statistics?.high_count || 0}</span>
                            </TabsTrigger>
                            <TabsTrigger value="medium" className="rounded-lg data-[state=active]:text-amber-500">
                                中风险 <span className="ml-2 text-xs bg-amber-500/10 text-amber-500 px-1.5 py-0.5 rounded-full">{statistics?.medium_count || 0}</span>
                            </TabsTrigger>
                            <TabsTrigger value="low" className="rounded-lg data-[state=active]:text-emerald-500">
                                低风险 <span className="ml-2 text-xs bg-emerald-500/10 text-emerald-500 px-1.5 py-0.5 rounded-full">{statistics?.low_count || 0}</span>
                            </TabsTrigger>
                        </TabsList>
                    </Tabs>

                    {/* View Mode Toggle */}
                    <div className="flex items-center gap-2 bg-muted/50 backdrop-blur-sm p-1 rounded-xl border border-border/50">
                        <button
                            onClick={() => setViewMode('table')}
                            className={`p-1 rounded-sm transition-all duration-200 ${viewMode === 'table'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                                }`}
                            title="表格视图"
                        >
                            <Icon icon="ic:twotone-table-chart" className="w-5 h-5" />
                        </button>
                        <button
                            onClick={() => setViewMode('chart')}
                            className={`p-1 rounded-sm transition-all duration-200 ${viewMode === 'chart'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                                }`}
                            title="图表视图"
                        >
                            <Icon icon="solar:chart-square-bold-duotone" className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Conditional View Rendering */}
                {viewMode === 'table' ? (
                    <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5 overflow-hidden">
                        <CardContent className="p-0">
                            <Table
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                columns={columns as any}
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                dataSource={filteredAlerts as any}
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                rowKey={(record: any) => `${record.province_id}-${record.year || ''}`}
                                loading={loading}
                                pagination={{
                                    pageSize: mode === 'range' ? 20 : 10,
                                    showSizeChanger: true,
                                    showTotal: (total) => `共 ${total} 条记录`,
                                    className: "p-4"
                                }}
                                scroll={{ x: 800 }}
                                rowClassName="hover:bg-muted/50 transition-colors"
                            />
                        </CardContent>
                    </Card>
                ) : (
                    <AlertsChartView
                        data={filteredAlerts.map(item => ({
                            province_id: item.province_id,
                            province_name: item.province_name,
                            year: 'year' in item ? (item as { year?: number }).year : undefined,
                            mi_index: item.mi_index,
                            seg_index: item.seg_index,
                            risk_level: item.risk_level,
                        }))}
                        loading={loading}
                        mode={mode}
                    />
                )}
            </div>

            {/* Province Lists Grid */}
            {statistics && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* High Risk */}
                    <Card className="border-red-200 dark:border-red-900/30 bg-red-50/30 dark:bg-red-950/10">
                        <CardHeader className="pb-3 border-b border-red-100 dark:border-red-900/20">
                            <CardTitle className="text-lg text-red-600 dark:text-red-400 flex items-center gap-2">
                                <Icon icon="solar:danger-circle-bold-duotone" className="w-5 h-5" />
                                重点预警清单
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <div className="flex flex-wrap gap-2">
                                {statistics.high_risk_provinces.map((name) => (
                                    <Badge key={name} variant="destructive" className="bg-red-500 hover:bg-red-600">{name}</Badge>
                                ))}
                                {statistics.high_risk_provinces.length === 0 && (
                                    <div className="flex flex-col items-center justify-center w-full py-4 text-muted-foreground/60 text-sm">
                                        <Icon icon="solar:check-circle-bold-duotone" className="w-8 h-8 mb-2 text-emerald-500/50" />
                                        暂无高风险省份
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Medium Risk */}
                    <Card className="border-amber-200 dark:border-amber-900/30 bg-amber-50/30 dark:bg-amber-950/10">
                        <CardHeader className="pb-3 border-b border-amber-100 dark:border-amber-900/20">
                            <CardTitle className="text-lg text-amber-600 dark:text-amber-400 flex items-center gap-2">
                                <Icon icon="solar:danger-triangle-bold-duotone" className="w-5 h-5" />
                                关注预警清单
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <div className="flex flex-wrap gap-2">
                                {statistics.medium_risk_provinces.map((name) => (
                                    <Badge key={name} className="bg-amber-500 hover:bg-amber-600">{name}</Badge>
                                ))}
                                {statistics.medium_risk_provinces.length === 0 && (
                                    <span className="text-muted-foreground text-sm">无</span>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Low Risk */}
                    <Card className="border-emerald-200 dark:border-emerald-900/30 bg-emerald-50/30 dark:bg-emerald-950/10">
                        <CardHeader className="pb-3 border-b border-emerald-100 dark:border-emerald-900/20">
                            <CardTitle className="text-lg text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                                <Icon icon="solar:shield-check-bold-duotone" className="w-5 h-5" />
                                安全运营清单
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <div className="flex flex-wrap gap-2">
                                {statistics.low_risk_provinces.map((name) => (
                                    <Badge key={name} className="bg-emerald-500 hover:bg-emerald-600">{name}</Badge>
                                ))}
                                {statistics.low_risk_provinces.length === 0 && (
                                    <span className="text-muted-foreground text-sm">无</span>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* AI智能体分析模块 */}
            <AIAgentPanel year={selectedYear} statistics={statistics} />
        </div>
    );
}
