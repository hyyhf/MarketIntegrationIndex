import { useEffect, useRef } from 'react';
import { Chart } from '@antv/g2';

interface HeatmapData {
    row: string;
    col: string;
    value: number;
}

interface MatrixHeatmapProps {
    provinces: string[];
    matrix: number[][];
    title?: string;
    height?: number;
}

export function MatrixHeatmap({ provinces, matrix, title, height = 500 }: MatrixHeatmapProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<Chart | null>(null);

    useEffect(() => {
        if (!containerRef.current || provinces.length === 0) return;

        if (chartRef.current) {
            chartRef.current.destroy();
        }

        // Convert matrix to heatmap data
        const data: HeatmapData[] = [];
        for (let i = 0; i < provinces.length; i++) {
            for (let j = 0; j < provinces.length; j++) {
                data.push({
                    row: provinces[i],
                    col: provinces[j],
                    value: matrix[i]?.[j] || 0,
                });
            }
        }

        const chart = new Chart({
            container: containerRef.current,
            autoFit: true,
            height,
            padding: [60, 20, 40, 80],
        });

        chart
            .data(data)
            .encode('x', 'col')
            .encode('y', 'row')
            .encode('color', 'value')
            .scale('color', {
                type: 'linear',
                range: ['#fff7ed', '#f97316', '#c2410c'],
            })
            .axis('x', {
                title: false,
                labelAutoRotate: true,
                labelAutoHide: true,
            })
            .axis('y', {
                title: false,
            })
            .legend({color:{
                position: 'right',
                title: "权重值",
            }});

        if (title) {
            chart.title({
                title,
                style: { fontSize: 14, fontWeight: 'bold' },
            });
        }

        chart
            .cell()
            .style('inset', 0.5)
            .tooltip({
                title: (d: Record<string, unknown>) => `${d.row} -> ${d.col}`,
                items: [{ field: 'value', name: '权重', valueFormatter: (v: number) => v.toFixed(4) }],
            });

        chart.render();
        chartRef.current = chart;

        return () => {
            if (chartRef.current) {
                chartRef.current.destroy();
                chartRef.current = null;
            }
        };
    }, [provinces, matrix, title, height]);

    return <div ref={containerRef} className="chart-container" />;
}
