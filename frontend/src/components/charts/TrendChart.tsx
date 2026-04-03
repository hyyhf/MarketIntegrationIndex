import { useEffect, useRef } from 'react';
import { Chart } from '@antv/g2';
import type { AssessmentResult } from '@/types';

interface TrendChartProps {
    data: Array<{
        year: number;
        province_name: string;
        mi_index: number;
    }>;
    height?: number;
}

export function TrendChart({ data, height = 300 }: TrendChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<Chart | null>(null);

    useEffect(() => {
        if (!containerRef.current || data.length === 0) return;

        // Destroy existing chart
        if (chartRef.current) {
            chartRef.current.destroy();
        }

        const chart = new Chart({
            container: containerRef.current,
            autoFit: true,
            height,
        });

        chart
            .data(data)
            .encode('x', 'year')
            .encode('y', 'mi_index')
            .encode('color', 'province_name')
            .scale('x', { type: 'linear', tickCount: data.length > 10 ? 10 : data.length })
            .scale('y', { nice: true })
            .axis('x', { title: '年份' })
            .axis('y', { title: '市场一体化指数 (MI)' })
            .legend({ color: { itemMarker: 'square', position: 'top' } });

        chart
            .line()
            .style('lineWidth', 2)
            .style('lineCap', 'round');

        chart
            .point()
            .style('r', 4)
            .tooltip({
                title: (d: Record<string, unknown>) => `${d.province_name} - ${d.year}`,
                items: [{ field: 'mi_index', name: 'MI指数' }],
            });

        chart.interaction('tooltip', { shared: true });
        chart.render();

        chartRef.current = chart;

        return () => {
            if (chartRef.current) {
                chartRef.current.destroy();
                chartRef.current = null;
            }
        };
    }, [data, height]);

    return <div ref={containerRef} className="chart-container" />;
}

interface BarChartProps {
    data: AssessmentResult[];
    height?: number;
}

export function ProvinceBarChart({ data, height = 400 }: BarChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<Chart | null>(null);

    useEffect(() => {
        if (!containerRef.current || data.length === 0) return;

        if (chartRef.current) {
            chartRef.current.destroy();
        }

        // Sort by MI index and add color field
        const sortedData = [...data]
            .sort((a, b) => b.mi_index - a.mi_index)
            .map(d => ({
                ...d,
                color: d.risk_level === 'high' ? '#ef4444' :
                    d.risk_level === 'medium' ? '#f59e0b' : '#22c55e'
            }));

        const chart = new Chart({
            container: containerRef.current,
            autoFit: true,
            height,
        });

        chart.coordinate({ transform: [{ type: 'transpose' }] });

        chart
            .interval()
            .data(sortedData)
            .encode('x', 'province_name')
            .encode('y', 'mi_index')
            .encode('color', 'color')
            .scale('color', { type: 'identity' })
            .axis('x', { title: false })
            .axis('y', { title: 'MI指数' })
            .style('radius', 4)
            .tooltip({
                title: (d: Record<string, unknown>) => String(d.province_name),
                items: [
                    { field: 'mi_index', name: 'MI指数' },
                    { field: 'risk_level', name: '风险等级' },
                ],
            });

        chart.render();
        chartRef.current = chart;

        return () => {
            if (chartRef.current) {
                chartRef.current.destroy();
                chartRef.current = null;
            }
        };
    }, [data, height]);

    return <div ref={containerRef} className="chart-container" />;
}

interface RiskDistributionProps {
    high: number;
    medium: number;
    low: number;
    height?: number;
}

export function RiskDistributionChart({ high, medium, low, height = 200 }: RiskDistributionProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<Chart | null>(null);

    useEffect(() => {
        if (!containerRef.current) return;

        if (chartRef.current) {
            chartRef.current.destroy();
        }

        const chartData = [
            { type: '高风险', value: high, color: '#ef4444' },
            { type: '中风险', value: medium, color: '#f59e0b' },
            { type: '低风险', value: low, color: '#22c55e' },
        ].filter(d => d.value > 0);

        if (chartData.length === 0) return;

        const chart = new Chart({
            container: containerRef.current,
            autoFit: true,
            height,
        });

        chart
            .data(chartData)
            .coordinate({ type: 'theta', innerRadius: 0.6 })
            .encode('y', 'value')
            .encode('color', 'type')
            .scale('color', {
                domain: ['高风险', '中风险', '低风险'],
                range: ['#ef4444', '#f59e0b', '#22c55e'],
            })
            .legend({ color: { itemMarker: 'bowtie', position: 'bottom' } });

        chart
            .interval()
            .transform({ type: 'stackY' })
            .style('stroke', '#fff')
            .style('lineWidth', 2)
            .tooltip({
                title: (d: Record<string, unknown>) => String(d.type),
                items: [{ field: 'value', name: '省份数' }],
            });

        chart
            .text()
            .style('text', `${high + medium + low}`)
            .style('x', '50%')
            .style('y', '50%')
            .style('textAlign', 'center')
            .style('fontSize', 24)
            .style('fontWeight', 'bold')
            .style('fill', 'currentColor');

        chart.render();
        chartRef.current = chart;

        return () => {
            if (chartRef.current) {
                chartRef.current.destroy();
                chartRef.current = null;
            }
        };
    }, [high, medium, low, height]);

    return <div ref={containerRef} className="chart-container" />;
}
