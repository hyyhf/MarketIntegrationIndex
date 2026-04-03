import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { TrendChart } from '@/components/charts/TrendChart';
import { MatrixHeatmap } from '@/components/charts/MatrixHeatmap';
import { assessmentApi, provinceApi, configApi } from '@/lib/api';
import type { Province, AssessmentResult, WeightMatrix, SystemParameters } from '@/types';
import { Icon } from '@iconify/react';

export default function Analysis() {
    const [provinces, setProvinces] = useState<Province[]>([]);
    const [selectedProvinces, setSelectedProvinces] = useState<number[]>([]);
    const [assessments, setAssessments] = useState<AssessmentResult[]>([]);
    const [geoMatrix, setGeoMatrix] = useState<WeightMatrix | null>(null);
    const [ecoMatrix, setEcoMatrix] = useState<WeightMatrix | null>(null);
    const [lambda, setLambda] = useState(0.1);
    const [calculating, setCalculating] = useState(false);

    // Load initial data
    useEffect(() => {
        const loadData = async () => {
            try {
                const [provincesData, configData] = await Promise.all([
                    provinceApi.getAll() as Promise<Province[]>,
                    configApi.getParameters() as Promise<SystemParameters>,
                ]);

                setProvinces(provincesData);
                setLambda(configData.lambda_param);

                // Select first 5 provinces by default
                if (provincesData.length > 0) {
                    setSelectedProvinces(provincesData.slice(0, 5).map(p => p.id));
                }
            } catch (error) {
                console.error('Failed to load data:', error);
            }
        };
        loadData();
    }, []);

    // Load trend data for selected provinces
    useEffect(() => {
        if (selectedProvinces.length === 0) return;

        const loadTrends = async () => {
            try {
                const allAssessments = await assessmentApi.getAll() as AssessmentResult[];
                const filtered = allAssessments.filter(a =>
                    selectedProvinces.includes(a.province_id)
                );
                setAssessments(filtered);
            } catch (error) {
                console.error('Failed to load trends:', error);
            }
        };
        loadTrends();
    }, [selectedProvinces]);

    // Load matrices
    useEffect(() => {
        const loadMatrices = async () => {
            try {
                const [geo, eco] = await Promise.all([
                    assessmentApi.getGeoMatrix() as Promise<WeightMatrix>,
                    assessmentApi.getEcoMatrix() as Promise<WeightMatrix>,
                ]);
                setGeoMatrix(geo);
                setEcoMatrix(eco);
            } catch (error) {
                console.error('Failed to load matrices:', error);
            }
        };
        loadMatrices();
    }, []);

    const handleLambdaChange = async (value: number[]) => {
        setLambda(value[0]);
    };

    const handleRecalculate = async () => {
        setCalculating(true);
        try {
            // 使用预览 API 进行实时计算，不保存到数据库
            const response = await assessmentApi.calculatePreview({ lambda_param: lambda }) as unknown as {
                success: boolean;
                results: AssessmentResult[];
            };

            if (response.success && response.results) {
                // 直接使用返回的计算结果
                const filtered = response.results.filter(a =>
                    selectedProvinces.includes(a.province_id)
                );
                setAssessments(filtered);
            }
        } catch (error) {
            console.error('Failed to recalculate:', error);
        } finally {
            setCalculating(false);
        }
    };

    // Prepare trend data
    const trendData = assessments.map(a => ({
        year: a.year,
        province_name: a.province_name,
        mi_index: a.mi_index,
    }));

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-foreground to-foreground/70">
                        市场分析
                    </h2>
                    <p className="text-muted-foreground mt-2 text-lg">
                        深度模拟与权重矩阵分析
                    </p>
                </div>
            </div>

            {/* Lambda Parameter Control */}
            <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent backdrop-blur-sm overflow-hidden relative">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -z-10 transform translate-x-12 -translate-y-12"></div>

                <CardHeader className="pb-2">
                    <CardTitle className="text-lg flex items-center gap-2">
                        <Icon icon="solar:tuning-square-2-bold-duotone" className="w-5 h-5 text-primary" />
                        地理因素权重参数 (Lambda)
                    </CardTitle>
                    <CardDescription>
                        动态调整地理距离在市场一体化评估中的权重占比
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col md:flex-row items-center gap-8">
                        <div className="flex-1 w-full space-y-4">
                            <Slider
                                value={[lambda]}
                                onValueChange={handleLambdaChange}
                                min={0}
                                max={1}
                                step={0.05}
                                className="w-full my-4"
                            />
                            <div className="flex justify-between text-xs text-muted-foreground font-medium">
                                <span className="flex items-center gap-1">
                                    <Icon icon="solar:bag-dollar-bold-duotone" className="w-4 h-4" />
                                    经济权重主导 (0)
                                </span>
                                <span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-mono">
                                    λ = {lambda}
                                </span>
                                <span className="flex items-center gap-1">
                                    <Icon icon="solar:earth-bold-duotone" className="w-4 h-4" />
                                    地理权重主导 (1)
                                </span>
                            </div>
                        </div>
                        <Button
                            onClick={handleRecalculate}
                            disabled={calculating}
                            className="w-full md:w-auto gap-2 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-lg shadow-orange-500/20 border-0"
                            size="lg"
                        >
                            <Icon
                                icon="solar:refresh-circle-bold-duotone"
                                className={`w-5 h-5 ${calculating ? 'animate-spin' : ''}`}
                            />
                            {calculating ? '实时计算中...' : '开始模拟计算'}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Province Selector Sidebar */}
                <Card className="lg:col-span-1 h-[700px] border-border/50 bg-card/50 backdrop-blur-sm flex flex-col">
                    <CardHeader className="pb-3 border-b border-border/50 shrink-0">
                        <CardTitle className="text-base font-medium flex items-center gap-2">
                            <Icon icon="solar:layers-minimalistic-bold-duotone" className="w-5 h-5 text-primary" />
                            分析对象选择
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4 flex-1 overflow-y-auto custom-scrollbar">
                        <div className="flex flex-wrap gap-2">
                            {provinces.map((province) => (
                                <Button
                                    key={province.id}
                                    variant={selectedProvinces.includes(province.id) ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => {
                                        if (selectedProvinces.includes(province.id)) {
                                            setSelectedProvinces(selectedProvinces.filter(id => id !== province.id));
                                        } else {
                                            setSelectedProvinces([...selectedProvinces, province.id]);
                                        }
                                    }}
                                    className={`text-xs h-8 ${selectedProvinces.includes(province.id)
                                        ? 'bg-primary text-primary-foreground shadow-sm'
                                        : 'bg-transparent border-border/50 hover:bg-muted'}`}
                                >
                                    {province.name}
                                </Button>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                {/* Analysis Tabs */}
                <div className="lg:col-span-3">
                    <Tabs defaultValue="trend" className="space-y-4">
                        <TabsList className="grid w-full grid-cols-3 p-1 bg-muted/50 backdrop-blur-sm rounded-xl">
                            <TabsTrigger value="trend" className="rounded-lg data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all duration-300">
                                <Icon icon="solar:graph-up-bold-duotone" className="w-4 h-4 mr-2" />
                                趋势异动分析
                            </TabsTrigger>
                            <TabsTrigger value="geo-matrix" className="rounded-lg data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all duration-300">
                                <Icon icon="solar:map-point-bold-duotone" className="w-4 h-4 mr-2" />
                                地理权重矩阵
                            </TabsTrigger>
                            <TabsTrigger value="eco-matrix" className="rounded-lg data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all duration-300">
                                <Icon icon="solar:wallet-money-bold-duotone" className="w-4 h-4 mr-2" />
                                经济权重矩阵
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="trend" className="mt-4 focus-visible:outline-none focus-visible:ring-0">
                            <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5">
                                <CardHeader>
                                    <CardTitle className="text-lg">市场一体化指数趋势</CardTitle>
                                    <CardDescription>
                                        多维度时间序列对比分析
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {trendData.length > 0 ? (
                                        <TrendChart data={trendData} height={500} />
                                    ) : (
                                        <div className="h-[500px] flex flex-col items-center justify-center text-muted-foreground gap-3">
                                            <Icon icon="solar:chart-2-bold-duotone" className="w-16 h-16 opacity-20" />
                                            <p>请在左侧选择省份查看趋势数据</p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>

                        <TabsContent value="geo-matrix" className="mt-4">
                            <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5">
                                <CardHeader>
                                    <CardTitle className="text-lg">地理权重矩阵 (W^g)</CardTitle>
                                    <CardDescription>
                                        基于球面距离倒数平方算法
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {geoMatrix ? (
                                        <MatrixHeatmap
                                            provinces={geoMatrix.provinces}
                                            matrix={geoMatrix.matrix}
                                            height={600}
                                        />
                                    ) : (
                                        <div className="h-[600px] flex items-center justify-center">
                                            <Icon icon="svg-spinners:3-dots-fade" className="w-10 h-10 text-primary" />
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>

                        <TabsContent value="eco-matrix" className="mt-4">
                            <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5">
                                <CardHeader>
                                    <CardTitle className="text-lg">经济权重矩阵 (W^e)</CardTitle>
                                    <CardDescription>
                                        基于GDP差异度的经济距离算法
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {ecoMatrix ? (
                                        <MatrixHeatmap
                                            provinces={ecoMatrix.provinces}
                                            matrix={ecoMatrix.matrix}
                                            height={600}
                                        />
                                    ) : (
                                        <div className="h-[600px] flex items-center justify-center">
                                            <Icon icon="svg-spinners:3-dots-fade" className="w-10 h-10 text-primary" />
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>
                </div>
            </div>
        </div>
    );
}
