import { useEffect, useRef } from 'react';
import { Chart } from '@antv/g2';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@iconify/react';

type AlertData = {
    province_id: number;
    province_name: string;
    year?: number;
    mi_index: number;
    seg_index: number;
    risk_level: string;
};

interface AlertsChartViewProps {
    data: AlertData[];
    loading?: boolean;
    mode: 'single' | 'range';
}

export default function AlertsChartView({ data, loading, mode }: AlertsChartViewProps) {
    const miChartRef = useRef<HTMLDivElement>(null);
    const segChartRef = useRef<HTMLDivElement>(null);
    const miChartInstanceRef = useRef<Chart | null>(null);
    const segChartInstanceRef = useRef<Chart | null>(null);

    // Risk level labels
    const riskLabels: Record<string, string> = {
        high: '高风险',
        medium: '中风险',
        low: '低风险',
    };

    useEffect(() => {
        if (!miChartRef.current || !segChartRef.current || loading || data.length === 0) return;

        // Cleanup previous charts
        if (miChartInstanceRef.current) {
            miChartInstanceRef.current.destroy();
            miChartInstanceRef.current = null;
        }
        if (segChartInstanceRef.current) {
            segChartInstanceRef.current.destroy();
            segChartInstanceRef.current = null;
        }

        // Prepare data for charts - use Chinese labels directly for color encoding
        const chartData = data.map(item => ({
            province: mode === 'range' ? `${item.province_name} (${item.year})` : item.province_name,
            mi_index: item.mi_index,
            seg_index: item.seg_index,
            risk_level: item.risk_level,
            risk_label: riskLabels[item.risk_level] || item.risk_level,
        })).sort((a, b) => a.mi_index - b.mi_index);

        // MI Index Chart
        const miChart = new Chart({
            container: miChartRef.current,
            autoFit: true,
            height: 400,
        });

        miChart
            .interval()
            .data(chartData)
            .encode('x', 'province')
            .encode('y', 'mi_index')
            .encode('color', 'risk_label')
            .scale('color', {
                domain: ['高风险', '中风险', '低风险'],
                range: ['#ef4444', '#f59e0b', '#22c55e'],
            })
            .axis('x', {
                labelAutoRotate: true,
                labelAutoHide: false,
                title: false,
                labelFontSize: 11,
            })
            .axis('y', {
                title: 'MI指数',
                titleFontSize: 12,
                titleFontWeight: 600,
                grid: true,
            })
            .tooltip({
                title: (d) => d.province,
                items: [
                    { field: 'mi_index', name: 'MI指数', valueFormatter: (v: number) => v.toFixed(4) },
                    { field: 'risk_label', name: '风险等级' },
                ],
            })
            .legend('color', {
                position: 'top',
                itemMarker: 'circle',
            })
            .style('radiusTopLeft', 4)
            .style('radiusTopRight', 4);

        miChart.render();
        miChartInstanceRef.current = miChart;

        // Seg Index Chart (sorted by seg_index descending)
        const segData = [...chartData].sort((a, b) => b.seg_index - a.seg_index);

        const segChart = new Chart({
            container: segChartRef.current,
            autoFit: true,
            height: 400,
        });

        segChart
            .interval()
            .data(segData)
            .encode('x', 'province')
            .encode('y', 'seg_index')
            .encode('color', 'risk_label')
            .scale('color', {
                domain: ['高风险', '中风险', '低风险'],
                range: ['#ef4444', '#f59e0b', '#22c55e'],
            })
            .axis('x', {
                labelAutoRotate: true,
                labelAutoHide: false,
                title: false,
                labelFontSize: 11,
            })
            .axis('y', {
                title: '分割度指数',
                titleFontSize: 12,
                titleFontWeight: 600,
                grid: true,
            })
            .tooltip({
                title: (d) => d.province,
                items: [
                    { field: 'seg_index', name: '分割度指数', valueFormatter: (v: number) => v.toFixed(6) },
                    { field: 'risk_label', name: '风险等级' },
                ],
            })
            .legend('color', {
                position: 'top',
                itemMarker: 'circle',
            })
            .style('radiusTopLeft', 4)
            .style('radiusTopRight', 4);

        segChart.render();
        segChartInstanceRef.current = segChart;

        return () => {
            if (miChartInstanceRef.current) {
                miChartInstanceRef.current.destroy();
                miChartInstanceRef.current = null;
            }
            if (segChartInstanceRef.current) {
                segChartInstanceRef.current.destroy();
                segChartInstanceRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data, loading, mode]);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <Icon icon="svg-spinners:3-dots-fade" className="w-12 h-12 text-primary" />
            </div>
        );
    }

    if (data.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-96 text-muted-foreground">
                <Icon icon="solar:chart-square-bold-duotone" className="w-16 h-16 mb-4 opacity-50" />
                <p>暂无数据</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
            {/* MI Index Chart */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5 overflow-hidden">
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg flex items-center gap-2">
                        <Icon icon="solar:chart-bold-duotone" className="w-5 h-5 text-primary" />
                        市场一体化指数 (MI)
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                        MI指数越高，市场一体化程度越好
                    </p>
                </CardHeader>
                <CardContent>
                    <div ref={miChartRef} className="w-full" />
                </CardContent>
            </Card>

            {/* Seg Index Chart */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5 overflow-hidden">
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg flex items-center gap-2">
                        <Icon icon="solar:graph-bold-duotone" className="w-5 h-5 text-amber-500" />
                        市场分割度指数 (Seg)
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                        分割度指数越低，市场一体化程度越好
                    </p>
                </CardHeader>
                <CardContent>
                    <div ref={segChartRef} className="w-full" />
                </CardContent>
            </Card>
        </div>
    );
}
