import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { dataApi, provinceApi } from '@/lib/api';
import type { Province, PriceIndex, GdpData, DataStatistics } from '@/types';
import { Icon } from '@iconify/react';

export default function DataManagement() {
    const [provinces, setProvinces] = useState<Province[]>([]);
    const [categories, setCategories] = useState<string[]>([]);
    const [statistics, setStatistics] = useState<DataStatistics | null>(null);
    const [priceData, setPriceData] = useState<PriceIndex[]>([]);
    const [gdpData, setGdpData] = useState<GdpData[]>([]);
    const [selectedCategory, setSelectedCategory] = useState<string>('');
    const [selectedProvince, setSelectedProvince] = useState<string>('all');
    const [selectedYear, setSelectedYear] = useState<string>('all');
    const [loading, setLoading] = useState(false);
    const [importing, setImporting] = useState(false);
    const [clearing, setClearing] = useState(false);

    // 分页状态
    const [pricePageSize, setPricePageSize] = useState(10);
    const [gdpPageSize, setGdpPageSize] = useState(10);
    const [provincePageSize, setProvincePageSize] = useState(10);

    // Load initial data
    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            try {
                const [provincesData, categoriesData, statsData] = await Promise.all([
                    provinceApi.getAll() as Promise<Province[]>,
                    dataApi.getCategories() as Promise<string[]>,
                    dataApi.getStatistics() as Promise<DataStatistics>,
                ]);

                setProvinces(provincesData);
                setCategories(categoriesData);
                setStatistics(statsData);

                if (categoriesData.length > 0) {
                    setSelectedCategory(categoriesData[0]);
                }
            } catch (error) {
                console.error('Failed to load data:', error);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, []);

    // Load price indices when category changes
    useEffect(() => {
        if (!selectedCategory) return;

        const loadPrices = async () => {
            try {
                const params: Record<string, string | number> = {
                    category: selectedCategory,
                    page_size: 10000 // Get all data
                };
                if (selectedProvince && selectedProvince !== 'all') {
                    params.province_id = Number(selectedProvince);
                }
                if (selectedYear && selectedYear !== 'all') {
                    params.year = Number(selectedYear);
                }
                const data = await dataApi.getPriceIndices(params) as { data: PriceIndex[] };
                setPriceData(data.data);
            } catch (error) {
                console.error('Failed to load prices:', error);
            }
        };
        loadPrices();
    }, [selectedCategory, selectedProvince, selectedYear]);

    // Generate years list
    const years = statistics?.price_year_range.min && statistics?.price_year_range.max
        ? Array.from(
            { length: statistics.price_year_range.max - statistics.price_year_range.min + 1 },
            (_, i) => (statistics.price_year_range.max || 0) - i
        )
        : [];

    // Load GDP data
    useEffect(() => {
        const loadGdp = async () => {
            try {
                const params: Record<string, string | number> = {};
                if (selectedProvince && selectedProvince !== 'all') {
                    params.province_id = Number(selectedProvince);
                }
                const data = await dataApi.getGdp(params) as GdpData[];
                setGdpData(data);
            } catch (error) {
                console.error('Failed to load GDP:', error);
            }
        };
        loadGdp();
    }, [selectedProvince]);

    const handleImport = async () => {
        setImporting(true);
        try {
            await dataApi.importData();
            // Reload statistics
            const statsData = await dataApi.getStatistics() as DataStatistics;
            setStatistics(statsData);
        } catch (error) {
            console.error('Failed to import data:', error);
        } finally {
            setImporting(false);
        }
    };

    const handleClear = async () => {
        if (!window.confirm('确定要清空所有数据吗？此操作不可恢复！')) {
            return;
        }
        setClearing(true);
        try {
            await dataApi.clearData();
            // Reload all data
            setProvinces([]);
            setCategories([]);
            setPriceData([]);
            setGdpData([]);
            const statsData = await dataApi.getStatistics() as DataStatistics;
            setStatistics(statsData);
        } catch (error) {
            console.error('Failed to clear data:', error);
        } finally {
            setClearing(false);
        }
    };

    // Price index table columns
    // 注意：保留一列不设宽度以适应弹性布局，避免出现白色垂直空隙
    const priceColumns: ColumnsType<PriceIndex> = [
        {
            title: '省份',
            dataIndex: 'province_name',
            key: 'province_name',
            width: '15%',
            render: (name: string) => <span className="font-medium">{name}</span>,
        },
        {
            title: '年份',
            dataIndex: 'year',
            key: 'year',
            width: '15%',
            sorter: (a, b) => a.year - b.year,
            render: (year: number) => <span className="font-mono text-muted-foreground">{year}</span>,
        },
        {
            title: '商品类别',
            dataIndex: 'category',
            key: 'category',
            width: '50%',
        },
        {
            title: '价格指数',
            dataIndex: 'value',
            key: 'value',
            width: '20%',
            sorter: (a, b) => a.value - b.value,
            render: (value: number) => <span className="font-mono font-bold text-primary">{value.toFixed(2)}</span>,
        },
    ];

    // GDP table columns
    const gdpColumns: ColumnsType<GdpData> = [
        {
            title: '省份',
            dataIndex: 'province_name',
            key: 'province_name',
            width: '30%',
            render: (name: string) => <span className="font-medium">{name}</span>,
        },
        {
            title: '年份',
            dataIndex: 'year',
            key: 'year',
            width: '20%',
            sorter: (a, b) => a.year - b.year,
            render: (year: number) => <span className="font-mono text-muted-foreground">{year}</span>,
        },
        {
            title: 'GDP (元)',
            dataIndex: 'value',
            key: 'value',
            width: '50%',
            sorter: (a, b) => a.value - b.value,
            render: (value: number) => <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{value.toLocaleString()}</span>,
        },
    ];

    // Province table columns
    // 注意：保留一列不设宽度以适应弹性布局
    const provinceColumns: ColumnsType<Province> = [
        {
            title: 'ID',
            dataIndex: 'id',
            key: 'id',
            width: '10%',
            render: (id: number) => <span className="text-muted-foreground">#{id}</span>,
        },
        {
            title: '省份名称',
            dataIndex: 'name',
            key: 'name',
            width: '30%',
            render: (name: string) => <span className="font-medium">{name}</span>,
        },
        {
            title: '经度',
            dataIndex: 'longitude',
            key: 'longitude',
            width: '30%',
            render: (value: number) => <span className="font-mono text-muted-foreground">{value.toFixed(2)}</span>,
        },
        {
            title: '纬度',
            dataIndex: 'latitude',
            key: 'latitude',
            width: '30%',
            render: (value: number) => <span className="font-mono text-muted-foreground">{value.toFixed(2)}</span>,
        },
    ];

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-foreground to-foreground/70">
                        数据管理
                    </h2>
                    <p className="text-muted-foreground mt-2 text-lg">
                        基础数据维护与管理
                    </p>
                </div>

                <div className="flex gap-3">
                    <Button
                        onClick={handleImport}
                        disabled={importing || clearing}
                        className="gap-2 bg-primary/90 hover:bg-primary shadow-lg shadow-primary/20"
                    >
                        <Icon icon="solar:cloud-upload-bold-duotone" className={`w-5 h-5 ${importing ? 'animate-bounce' : ''}`} />
                        {importing ? '数据导入中...' : '导入原始数据'}
                    </Button>
                    <Button
                        variant="destructive"
                        onClick={handleClear}
                        disabled={importing || clearing}
                        className="gap-2 shadow-lg shadow-red-500/20"
                    >
                        <Icon icon="solar:trash-bin-trash-bold-duotone" className={`w-5 h-5 ${clearing ? 'animate-ping' : ''}`} />
                        {clearing ? '清空数据中...' : '清空所有数据'}
                    </Button>
                </div>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatsCard
                    title="省份数量"
                    value={statistics?.province_count || 0}
                    subtitle="个省级行政区"
                    icon="solar:map-point-bold-duotone"
                    variant="primary"
                />
                <StatsCard
                    title="商品类别"
                    value={statistics?.category_count || 0}
                    subtitle="类关键商品"
                    icon="solar:bag-heart-bold-duotone"
                    variant="warning"
                />
                <StatsCard
                    title="价格指数记录"
                    value={(statistics?.price_index_count || 0).toLocaleString()}
                    subtitle="条历史数据"
                    icon="solar:chart-square-bold-duotone"
                    variant="success"
                />
                <StatsCard
                    title="GDP记录"
                    value={(statistics?.gdp_count || 0).toLocaleString()}
                    subtitle="条经济数据"
                    icon="solar:database-bold-duotone"
                    variant="default"
                />
            </div>

            {/* Data Year Range Info */}
            {statistics && (
                <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
                    <CardContent className="pt-6">
                        <div className="flex flex-wrap gap-8 items-center">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-blue-500/10">
                                    <Icon icon="solar:calendar-date-bold-duotone" className="w-5 h-5 text-blue-500" />
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-xs text-muted-foreground uppercase tracking-wider">价格指数年份范围</span>
                                    <span className="font-mono font-bold text-lg">
                                        {statistics.price_year_range.min || '-'} <span className="text-muted-foreground mx-1">/</span> {statistics.price_year_range.max || '-'}
                                    </span>
                                </div>
                            </div>
                            <div className="h-8 w-px bg-border/50 hidden sm:block" />
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-emerald-500/10">
                                    <Icon icon="solar:calendar-date-bold-duotone" className="w-5 h-5 text-emerald-500" />
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-xs text-muted-foreground uppercase tracking-wider">GDP年份范围</span>
                                    <span className="font-mono font-bold text-lg">
                                        {statistics.gdp_year_range.min || '-'} <span className="text-muted-foreground mx-1">/</span> {statistics.gdp_year_range.max || '-'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Data Tabs */}
            <Tabs defaultValue="prices" className="space-y-6">
                <TabsList className="grid w-full grid-cols-3 p-1 bg-muted/50 backdrop-blur-sm rounded-xl">
                    <TabsTrigger value="prices" className="rounded-lg data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all duration-300">
                        <Icon icon="solar:tag-price-bold-duotone" className="w-4 h-4 mr-2" />
                        价格指数数据
                    </TabsTrigger>
                    <TabsTrigger value="gdp" className="rounded-lg data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all duration-300">
                        <Icon icon="solar:wad-of-money-bold-duotone" className="w-4 h-4 mr-2" />
                        GDP数据
                    </TabsTrigger>
                    <TabsTrigger value="provinces" className="rounded-lg data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all duration-300">
                        <Icon icon="solar:map-bold-duotone" className="w-4 h-4 mr-2" />
                        省份基础信息
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="prices" className="mt-0">
                    <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5">
                        <CardHeader>
                            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                                <div>
                                    <CardTitle className="text-lg">商品价格指数数据</CardTitle>
                                    <CardDescription>各省份各类商品零售价格指数明细</CardDescription>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                                        <SelectTrigger className="w-[180px] bg-background/50">
                                            <SelectValue placeholder="选择商品类别" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {categories.map((cat) => (
                                                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Select value={selectedYear} onValueChange={setSelectedYear}>
                                        <SelectTrigger className="w-[120px] bg-background/50">
                                            <SelectValue placeholder="全部年份" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">全部年份</SelectItem>
                                            {years.map((y) => (
                                                <SelectItem key={y} value={y.toString()}>{y}年</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Select value={selectedProvince} onValueChange={setSelectedProvince}>
                                        <SelectTrigger className="w-[120px] bg-background/50">
                                            <SelectValue placeholder="全部省份" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">全部省份</SelectItem>
                                            {provinces.map((p) => (
                                                <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <Table
                                columns={priceColumns}
                                dataSource={priceData}
                                rowKey="id"
                                loading={loading}
                                tableLayout="fixed"
                                pagination={{
                                    pageSize: pricePageSize,
                                    showSizeChanger: true,
                                    pageSizeOptions: ['10', '20', '50', '100'],
                                    onShowSizeChange: (_, size) => setPricePageSize(size),
                                    showTotal: (total) => `共 ${total} 条记录`,
                                    className: "p-4"
                                }}
                                scroll={{ y: 400 }}
                                sticky
                                virtual={false}
                                size="middle"
                                rowClassName="hover:bg-muted/50 transition-colors"
                            />
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="gdp" className="mt-0">
                    <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5">
                        <CardHeader>
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                <div>
                                    <CardTitle className="text-lg">GDP数据</CardTitle>
                                    <CardDescription>各省份人均地区生产总值（元/人）</CardDescription>
                                </div>
                                <Select value={selectedProvince} onValueChange={setSelectedProvince}>
                                    <SelectTrigger className="w-[140px] bg-background/50">
                                        <SelectValue placeholder="全部省份" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">全部省份</SelectItem>
                                        {provinces.map((p) => (
                                            <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <Table
                                columns={gdpColumns}
                                dataSource={gdpData}
                                rowKey="id"
                                loading={loading}
                                tableLayout="fixed"
                                pagination={{
                                    pageSize: gdpPageSize,
                                    showSizeChanger: true,
                                    pageSizeOptions: ['10', '20', '50', '100'],
                                    onShowSizeChange: (_, size) => setGdpPageSize(size),
                                    showTotal: (total) => `共 ${total} 条记录`,
                                    className: "p-4"
                                }}
                                scroll={{ y: 400 }}
                                sticky
                                virtual={false}
                                size="middle"
                                rowClassName="hover:bg-muted/50 transition-colors"
                            />
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="provinces" className="mt-0">
                    <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl shadow-black/5">
                        <CardHeader>
                            <CardTitle className="text-lg">省份地理信息</CardTitle>
                            <CardDescription>各省份经纬度坐标信息</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table
                                columns={provinceColumns}
                                dataSource={provinces}
                                rowKey="id"
                                loading={loading}
                                tableLayout="fixed"
                                pagination={{
                                    pageSize: provincePageSize,
                                    showSizeChanger: true,
                                    pageSizeOptions: ['10', '20', '50', '100'],
                                    onShowSizeChange: (_, size) => setProvincePageSize(size),
                                    showTotal: (total) => `共 ${total} 条记录`,
                                    className: "p-4"
                                }}
                                scroll={{ y: 400 }}
                                sticky
                                virtual={false}
                                size="middle"
                                rowClassName="hover:bg-muted/50 transition-colors"
                            />
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
