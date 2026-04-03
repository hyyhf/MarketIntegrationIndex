import { useState, useEffect } from 'react';
import { Icon } from '@iconify/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { RiskLevelBar } from '@/components/dashboard/RiskBadge';
import { ProvinceBarChart, RiskDistributionChart } from '@/components/charts/TrendChart';
import { ChinaAlertMap } from '@/components/charts/ChinaAlertMap';
import { assessmentApi, alertApi, dataApi } from '@/lib/api';
import type {
    AssessmentResult,
    AssessmentSummary,
    AlertListResponse,
    DataStatistics
} from '@/types';

export default function Dashboard() {
    const [loading, setLoading] = useState(true);
    const [selectedYear, setSelectedYear] = useState<number | null>(null);
    const [availableYears, setAvailableYears] = useState<number[]>([]);
    const [assessments, setAssessments] = useState<AssessmentResult[]>([]);
    const [summary, setSummary] = useState<AssessmentSummary | null>(null);
    const [alerts, setAlerts] = useState<AlertListResponse | null>(null);
    const [stats, setStats] = useState<DataStatistics | null>(null);
    const [calculating, setCalculating] = useState(false);

    // Load available years
    useEffect(() => {
        const loadYears = async () => {
            try {
                const data = await assessmentApi.getAvailableYears() as { available_years: number[]; calculated_years: number[] };
                setAvailableYears(data.calculated_years);
                if (data.calculated_years.length > 0) {
                    setSelectedYear(Math.max(...data.calculated_years));
                }
            } catch (error) {
                console.error('Failed to load years:', error);
            }
        };
        loadYears();
    }, []);

    // Load data for selected year
    useEffect(() => {
        if (!selectedYear) return;

        const loadData = async () => {
            setLoading(true);
            try {
                const [assessmentData, alertData, statsData] = await Promise.all([
                    assessmentApi.getByYear(selectedYear) as Promise<{ results: AssessmentResult[]; summary: AssessmentSummary }>,
                    alertApi.getAlerts(selectedYear) as Promise<AlertListResponse>,
                    dataApi.getStatistics() as Promise<DataStatistics>,
                ]);

                setAssessments(assessmentData.results);
                setSummary(assessmentData.summary);
                setAlerts(alertData);
                setStats(statsData);
            } catch (error) {
                console.error('Failed to load dashboard data:', error);
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [selectedYear]);

    const handleCalculate = async () => {
        setCalculating(true);
        try {
            await assessmentApi.calculate({ year: selectedYear || undefined });
            // Reload data
            if (selectedYear) {
                const data = await assessmentApi.getByYear(selectedYear) as { results: AssessmentResult[]; summary: AssessmentSummary };
                setAssessments(data.results);
                setSummary(data.summary);
            }
        } catch (error) {
            console.error('Failed to calculate:', error);
        } finally {
            setCalculating(false);
        }
    };

    return (
        <div className="space-y-8">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-foreground to-foreground/70">
                        全景概览
                    </h2>
                    <p className="text-muted-foreground mt-2 text-lg">
                        深度洞察区域市场一体化态势
                    </p>
                </div>

                <div className="flex items-center gap-3 bg-card/40 p-1.5 rounded-xl border border-border/50 backdrop-blur-sm">
                    <Select
                        value={selectedYear?.toString() || ''}
                        onValueChange={(v) => setSelectedYear(Number(v))}
                    >
                        <SelectTrigger className="w-[120px] border-none bg-transparent hover:bg-muted/50 focus:ring-0">
                            <Icon icon="solar:calendar-date-bold-duotone" className="w-4 h-4 mr-2 text-primary" />
                            <SelectValue placeholder="年份" />
                        </SelectTrigger>
                        <SelectContent>
                            {availableYears.map((year) => (
                                <SelectItem key={year} value={year.toString()}>
                                    {year} 年度
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <div className="h-6 w-px bg-border/50" />

                    <Button
                        onClick={handleCalculate}
                        disabled={calculating}
                        variant="ghost"
                        size="sm"
                        className="gap-2 hover:bg-primary/10 hover:text-primary"
                    >
                        <Icon
                            icon="solar:refresh-circle-bold-duotone"
                            className={`w-5 h-5 ${calculating ? 'animate-spin' : ''}`}
                        />
                        {calculating ? '计算中...' : '重新计算'}
                    </Button>
                </div>
            </div>

            {/* Premium Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatsCard
                    title="监测省份覆盖"
                    value={summary?.total_provinces || stats?.province_count || 0}
                    subtitle="个省级行政区"
                    icon="solar:map-point-bold-duotone"
                    variant="primary"
                    trend={{ value: 2.5, direction: 'up' }}
                />
                <StatsCard
                    title="平均市场一体化指数"
                    value={summary?.avg_mi_index?.toFixed(2) || '-'}
                    subtitle="整体水平稳步提升"
                    icon="solar:graph-up-bold-duotone"
                    variant="success"
                    trend={{ value: 0.8, direction: 'up' }}
                />
                <StatsCard
                    title="高风险警示"
                    value={summary?.high_risk_count || 0}
                    subtitle="需重点关注省份"
                    icon="solar:shield-warning-bold-duotone"
                    variant="danger"
                    trend={{ value: 1, direction: 'down' }}
                />
                <StatsCard
                    title="商品与数据"
                    value={stats?.category_count || 16}
                    subtitle="类关键民生商品"
                    icon="solar:database-bold-duotone"
                    variant="warning"
                />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Ranking Chart */}
                <Card className="lg:col-span-2 border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <div>
                            <CardTitle className="text-xl font-bold flex items-center gap-2">
                                <Icon icon="solar:ranking-bold-duotone" className="w-5 h-5 text-primary" />
                                省份MI指数排名
                            </CardTitle>
                            <CardDescription className="text-sm">
                                {selectedYear}年度各省份市场一体化指数横向对比
                            </CardDescription>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            className="gap-2 text-xs"
                            onClick={() => {
                                // 导出CSV
                                if (assessments.length === 0) return;

                                const headers = ['省份', 'MI指数', '分割指数', '风险等级', '年度'];
                                const rows = assessments
                                    .sort((a, b) => b.mi_index - a.mi_index)
                                    .map(a => [
                                        a.province_name,
                                        a.mi_index.toFixed(4),
                                        a.seg_index.toFixed(4),
                                        a.risk_level === 'high' ? '高风险' : a.risk_level === 'medium' ? '中风险' : '低风险',
                                        a.year.toString()
                                    ]);

                                // 添加BOM以支持中文
                                const BOM = '\uFEFF';
                                const csvContent = BOM + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
                                const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                                const url = URL.createObjectURL(blob);
                                const link = document.createElement('a');
                                link.href = url;
                                link.download = `省份MI指数排名_${selectedYear}年.csv`;
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                URL.revokeObjectURL(url);
                            }}
                        >
                            <Icon icon="solar:export-bold" className="w-4 h-4" />
                            导出CSV
                        </Button>
                    </CardHeader>
                    <CardContent className="pt-4">
                        {loading ? (
                            <div className="h-[600px] flex items-center justify-center">
                                <Icon icon="svg-spinners:3-dots-fade" className="w-10 h-10 text-primary" />
                            </div>
                        ) : (
                            <ProvinceBarChart data={assessments} height={650} />
                        )}
                    </CardContent>
                </Card>

                {/* Risk Distribution & Overview */}
                <div className="space-y-6">
                    <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg font-bold flex items-center gap-2">
                                <Icon icon="solar:pie-chart-2-bold-duotone" className="w-5 h-5 text-primary" />
                                风险等级分布
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {summary && (
                                <RiskDistributionChart
                                    high={summary.high_risk_count}
                                    medium={summary.medium_risk_count}
                                    low={summary.low_risk_count}
                                    height={250}
                                />
                            )}
                            <div className="mt-4 pt-4 border-t border-border/40">
                                <RiskLevelBar
                                    high={summary?.high_risk_count || 0}
                                    medium={summary?.medium_risk_count || 0}
                                    low={summary?.low_risk_count || 0}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Quick Alerts */}
                    <Card className="flex-1 border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5">
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-lg font-bold flex items-center gap-2">
                                    <Icon icon="solar:bell-bing-bold-duotone" className="w-5 h-5 text-red-500" />
                                    重点关注
                                </CardTitle>
                                <span className="text-xs font-mono bg-red-500/10 text-red-500 px-2 py-0.5 rounded-full">
                                    {alerts?.alerts.filter(a => a.risk_level === 'high').length || 0} 待处理
                                </span>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-3 max-h-[220px] overflow-y-auto pr-2 custom-scrollbar">
                                {alerts?.alerts.filter(a => a.risk_level !== 'low').slice(0, 5).map(alert => (
                                    <div key={alert.province_id} className="flex items-center justify-between p-3 rounded-lg bg-red-50/50 dark:bg-red-950/10 border border-red-100 dark:border-red-900/20">
                                        <div className="flex items-center gap-3">
                                            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                            <span className="font-medium text-sm">{alert.province_name}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-muted-foreground">MI指数:</span>
                                            <span className="text-sm font-bold font-mono text-red-600 dark:text-red-400">
                                                {alert.mi_index.toFixed(2)}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                                {(!alerts || alerts.alerts.length === 0) && (
                                    <div className="text-center py-8 text-muted-foreground text-sm">
                                        暂无高风险预警
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* China Alert Map Section */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <div>
                        <CardTitle className="text-xl font-bold flex items-center gap-2">
                            <Icon icon="solar:earth-bold-duotone" className="w-5 h-5 text-primary" />
                            全国预警态势图
                        </CardTitle>
                        <CardDescription className="text-sm">
                            {selectedYear}年度各省份市场一体化风险分布
                        </CardDescription>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 text-xs">
                            <div className="flex items-center gap-1.5">
                                <div className="w-3 h-3 rounded bg-red-500/60 animate-pulse" />
                                <span className="text-muted-foreground">高风险 {summary?.high_risk_count || 0}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <div className="w-3 h-3 rounded bg-amber-500/50" />
                                <span className="text-muted-foreground">中风险 {summary?.medium_risk_count || 0}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <div className="w-3 h-3 rounded bg-green-500/40" />
                                <span className="text-muted-foreground">低风险 {summary?.low_risk_count || 0}</span>
                            </div>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="h-[500px] flex items-center justify-center">
                            <Icon icon="svg-spinners:3-dots-fade" className="w-10 h-10 text-primary" />
                        </div>
                    ) : (
                        <ChinaAlertMap
                            alerts={alerts?.alerts || []}
                            height={800}
                            onProvinceClick={(name) => console.log('Clicked province:', name)}
                        />
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
