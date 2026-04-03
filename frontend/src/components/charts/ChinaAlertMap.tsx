import { useEffect, useRef, useState } from 'react';
import { Scene, PolygonLayer, LineLayer, PointLayer, Popup } from '@antv/l7';
import { Map } from '@antv/l7-maps';
import type { Alert } from '@/types';

// GeoJSON Feature 类型定义
interface GeoJSONFeature {
    type: string;
    properties: Record<string, unknown>;
    geometry: unknown;
}

interface GeoJSONData {
    type: string;
    features: GeoJSONFeature[];
}

// L7 事件类型
interface L7LayerEvent {
    feature?: {
        properties?: Record<string, unknown>;
    };
    lngLat?: { lng: number; lat: number };
}

interface ChinaMapProps {
    alerts: Alert[];
    height?: number;
    onProvinceClick?: (provinceName: string) => void;
}

// 省份名称映射（用于匹配 GeoJSON 中的名称）
const PROVINCE_NAME_MAP: Record<string, string> = {
    '北京市': '北京',
    '天津市': '天津',
    '上海市': '上海',
    '重庆市': '重庆',
    '内蒙古自治区': '内蒙古',
    '新疆维吾尔自治区': '新疆',
    '西藏自治区': '西藏',
    '宁夏回族自治区': '宁夏',
    '广西壮族自治区': '广西',
    '香港特别行政区': '香港',
    '澳门特别行政区': '澳门',
};

// 中国省份中心点坐标
const PROVINCE_CENTERS: Record<string, [number, number]> = {
    '北京市': [116.4, 39.9],
    '天津市': [117.2, 39.1],
    '河北省': [114.5, 38.0],
    '山西省': [112.5, 37.9],
    '内蒙古自治区': [111.7, 40.8],
    '辽宁省': [123.4, 41.8],
    '吉林省': [126.5, 43.9],
    '黑龙江省': [126.6, 45.8],
    '上海市': [121.5, 31.2],
    '江苏省': [118.8, 32.1],
    '浙江省': [120.2, 30.3],
    '安徽省': [117.3, 31.9],
    '福建省': [119.3, 26.1],
    '江西省': [115.9, 28.7],
    '山东省': [117.0, 36.7],
    '河南省': [113.7, 34.8],
    '湖北省': [114.3, 30.6],
    '湖南省': [112.9, 28.2],
    '广东省': [113.3, 23.1],
    '广西壮族自治区': [108.3, 22.8],
    '海南省': [110.3, 20.0],
    '重庆市': [106.5, 29.6],
    '四川省': [104.1, 30.7],
    '贵州省': [106.7, 26.6],
    '云南省': [102.7, 25.0],
    '西藏自治区': [91.1, 29.6],
    '陕西省': [108.9, 34.3],
    '甘肃省': [103.8, 36.1],
    '青海省': [101.8, 36.6],
    '宁夏回族自治区': [106.3, 38.5],
    '新疆维吾尔自治区': [87.6, 43.8],
    '台湾省': [121.5, 25.0],
    '香港特别行政区': [114.2, 22.3],
    '澳门特别行政区': [113.5, 22.2],
};

export function ChinaAlertMap({ alerts, height = 500, onProvinceClick }: ChinaMapProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const sceneRef = useRef<Scene | null>(null);
    const popupRef = useRef<Popup | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!containerRef.current) return;

        let mounted = true;

        const initMap = async () => {
            try {
                setLoading(true);
                setError(null);

                // 销毁已存在的场景
                if (sceneRef.current) {
                    sceneRef.current.destroy();
                    sceneRef.current = null;
                }

                // 获取中国地图 GeoJSON 数据
                const response = await fetch('https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json');
                if (!response.ok) {
                    throw new Error('Failed to load map data');
                }
                const geoData = await response.json();

                if (!mounted) return;

                // 创建 Scene
                const scene = new Scene({
                    id: containerRef.current!,
                    map: new Map({
                        style: 'blank',
                        center: [104.5, 35],
                        zoom: 3.5,
                        minZoom: 2,
                        maxZoom: 8,
                    }),
                    logoVisible: false,
                });

                sceneRef.current = scene;

                scene.on('loaded', () => {
                    if (!mounted) return;

                    // 处理数据，为每个省份添加风险信息
                    const processedData: GeoJSONData = {
                        ...geoData,
                        features: geoData.features.map((feature: GeoJSONFeature) => {
                            const name = feature.properties.name as string;
                            // 匹配预警数据
                            const alert = alerts.find(a => {
                                const mappedName = PROVINCE_NAME_MAP[a.province_name] || a.province_name;
                                return name === mappedName ||
                                    name === a.province_name ||
                                    a.province_name.includes(name) ||
                                    name.includes(a.province_name.replace(/省|市|自治区|壮族|回族|维吾尔/g, ''));
                            });

                            return {
                                ...feature,
                                properties: {
                                    ...feature.properties,
                                    riskLevel: alert?.risk_level || 'none',
                                    miIndex: alert?.mi_index || 0,
                                    provinceName: alert?.province_name || name,
                                }
                            };
                        })
                    };

                    // 添加省份填充层
                    const fillLayer = new PolygonLayer({
                        name: 'province-fill',
                        autoFit: true,
                    })
                        .source(processedData)
                        .shape('fill')
                        .color('riskLevel', (riskLevel: string) => {
                            switch (riskLevel) {
                                case 'high': return 'rgba(239, 68, 68, 0.6)';
                                case 'medium': return 'rgba(245, 158, 11, 0.5)';
                                case 'low': return 'rgba(34, 197, 94, 0.4)';
                                default: return 'rgba(148, 163, 184, 0.3)';
                            }
                        })
                        .style({
                            opacity: 1,
                        })
                        .active({
                            color: 'rgba(249, 115, 22, 0.8)',
                        });

                    // 添加省份边界线层
                    const lineLayer = new LineLayer({
                        name: 'province-line',
                    })
                        .source(processedData)
                        .shape('line')
                        .size(0.8)
                        .color('rgba(255, 255, 255, 0.8)')
                        .style({
                            opacity: 1,
                        });

                    // 创建省份标签数据
                    const labelData = alerts.map(alert => {
                        const center = PROVINCE_CENTERS[alert.province_name];
                        if (!center) return null;
                        return {
                            lng: center[0],
                            lat: center[1],
                            name: alert.province_name.replace(/省|市|自治区|壮族|回族|维吾尔|特别行政区/g, ''),
                            miIndex: alert.mi_index,
                            riskLevel: alert.risk_level,
                        };
                    }).filter(Boolean);

                    // 添加省份名称标签层
                    if (labelData.length > 0) {
                        const labelLayer = new PointLayer({
                            name: 'province-labels',
                            zIndex: 20,
                        })
                            .source(labelData, {
                                parser: {
                                    type: 'json',
                                    x: 'lng',
                                    y: 'lat',
                                }
                            })
                            .shape('name', 'text')
                            .size(12)
                            .color('riskLevel', (riskLevel: string) => {
                                switch (riskLevel) {
                                    case 'high': return '#991b1b';
                                    case 'medium': return '#92400e';
                                    case 'low': return '#166534';
                                    default: return '#475569';
                                }
                            })
                            .style({
                                textAnchor: 'center',
                                textOffset: [0, 0],
                                fontWeight: 600,
                                textAllowOverlap: true,
                                stroke: '#fff',
                                strokeWidth: 2,
                            });

                        scene.addLayer(labelLayer);
                    }

                    // 添加高风险省份的脉冲动画点
                    const highRiskAlerts = alerts.filter(a => a.risk_level === 'high');
                    const pulseData = highRiskAlerts.map(alert => {
                        const center = PROVINCE_CENTERS[alert.province_name];
                        if (!center) return null;
                        return {
                            lng: center[0],
                            lat: center[1],
                            name: alert.province_name,
                            miIndex: alert.mi_index,
                            riskLevel: alert.risk_level,
                        };
                    }).filter(Boolean);

                    if (pulseData.length > 0) {
                        const pulseLayer = new PointLayer({
                            name: 'pulse-points',
                            zIndex: 10,
                        })
                            .source(pulseData, {
                                parser: {
                                    type: 'json',
                                    x: 'lng',
                                    y: 'lat',
                                }
                            })
                            .shape('radar')
                            .size(20)
                            .color('#ef4444')
                            .style({
                                opacity: 0.6,
                            })
                            .animate(true);

                        scene.addLayer(pulseLayer);
                    }

                    // 添加中风险省份的标记点
                    const mediumRiskAlerts = alerts.filter(a => a.risk_level === 'medium');
                    const markerData = mediumRiskAlerts.map(alert => {
                        const center = PROVINCE_CENTERS[alert.province_name];
                        if (!center) return null;
                        return {
                            lng: center[0],
                            lat: center[1],
                            name: alert.province_name,
                            miIndex: alert.mi_index,
                            riskLevel: alert.risk_level,
                        };
                    }).filter(Boolean);

                    if (markerData.length > 0) {
                        const markerLayer = new PointLayer({
                            name: 'marker-points',
                            zIndex: 9,
                        })
                            .source(markerData, {
                                parser: {
                                    type: 'json',
                                    x: 'lng',
                                    y: 'lat',
                                }
                            })
                            .shape('circle')
                            .size(15)
                            .color('#f59e0b')
                            .style({
                                opacity: 0.8,
                                stroke: '#fff',
                                strokeWidth: 2,
                            });

                        scene.addLayer(markerLayer);
                    }

                    scene.addLayer(fillLayer);
                    scene.addLayer(lineLayer);

                    // 创建 Popup
                    const popup = new Popup({
                        offsets: [0, 10],
                        closeButton: false,
                        closeOnClick: false,
                        className: 'l7-custom-popup',
                    });
                    popupRef.current = popup;

                    // 添加鼠标移入事件显示 Tooltip
                    fillLayer.on('mousemove', (e: L7LayerEvent) => {
                        const props = e.feature?.properties;
                        if (props && e.lngLat) {
                            const riskLevel = props.riskLevel as string;
                            const miIndex = props.miIndex as number;
                            const provinceName = (props.provinceName || props.name) as string;

                            const riskText = riskLevel === 'high' ? '高风险' :
                                riskLevel === 'medium' ? '中风险' :
                                    riskLevel === 'low' ? '低风险' : '无数据';

                            const riskColor = riskLevel === 'high' ? '#dc2626' :
                                riskLevel === 'medium' ? '#d97706' :
                                    riskLevel === 'low' ? '#16a34a' : '#64748b';

                            popup.setLnglat([e.lngLat.lng, e.lngLat.lat]);
                            popup.setHTML(`
                                <div style="padding: 12px 16px; font-size: 13px; min-width: 140px; background: rgba(255,255,255,0.98); border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);">
                                    <div style="font-weight: 700; font-size: 15px; margin-bottom: 8px; color: #1e293b;">${provinceName}</div>
                                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                                        <span style="color: #64748b;">MI指数</span>
                                        <span style="font-weight: 700; font-family: monospace; color: ${riskColor}; font-size: 16px;">
                                            ${miIndex ? miIndex.toFixed(2) : '-'}
                                        </span>
                                    </div>
                                    <div style="display: flex; justify-content: space-between; align-items: center;">
                                        <span style="color: #64748b;">风险等级</span>
                                        <span style="font-weight: 600; padding: 2px 8px; border-radius: 4px; font-size: 12px; background: ${riskColor}20; color: ${riskColor};">
                                            ${riskText}
                                        </span>
                                    </div>
                                </div>
                            `);
                            scene.addPopup(popup);
                        }
                    });

                    // 鼠标移出时隐藏 Tooltip
                    fillLayer.on('mouseout', () => {
                        if (popupRef.current) {
                            popupRef.current.remove();
                        }
                    });

                    // 添加点击事件
                    fillLayer.on('click', (e: L7LayerEvent) => {
                        const provinceName = e.feature?.properties?.provinceName as string | undefined;
                        if (provinceName && onProvinceClick) {
                            onProvinceClick(provinceName);
                        }
                    });

                    setLoading(false);
                });
            } catch (err) {
                console.error('Map initialization error:', err);
                if (mounted) {
                    setError(err instanceof Error ? err.message : 'Failed to initialize map');
                    setLoading(false);
                }
            }
        };

        initMap();

        return () => {
            mounted = false;
            if (popupRef.current) {
                popupRef.current.remove();
            }
            if (sceneRef.current) {
                sceneRef.current.destroy();
                sceneRef.current = null;
            }
        };
    }, [alerts, onProvinceClick]);

    if (error) {
        return (
            <div
                className="flex items-center justify-center bg-muted/20 rounded-lg"
                style={{ height }}
            >
                <div className="text-center text-muted-foreground">
                    <p>地图加载失败</p>
                    <p className="text-sm mt-1">{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="relative rounded-lg overflow-hidden" style={{ height }}>
            <div ref={containerRef} className="w-full h-full" />
            {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-2">
                        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                        <span className="text-sm text-muted-foreground">加载地图中...</span>
                    </div>
                </div>
            )}

            {/* 图例 */}
            <div className="absolute bottom-4 left-4 bg-background/90 backdrop-blur-sm rounded-lg p-3 border border-border/50 shadow-lg">
                <div className="text-xs font-medium mb-2">风险等级</div>
                <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded bg-red-500/60 flex items-center justify-center">
                            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        </div>
                        <span className="text-xs">高风险</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded bg-amber-500/50" />
                        <span className="text-xs">中风险</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded bg-green-500/40" />
                        <span className="text-xs">低风险</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded bg-slate-400/30" />
                        <span className="text-xs">无数据</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
