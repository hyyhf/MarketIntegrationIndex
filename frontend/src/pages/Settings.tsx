import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { configApi, assessmentApi } from '@/lib/api';
import type { SystemParameters } from '@/types';
import { Icon } from '@iconify/react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export default function Settings() {
    const [parameters, setParameters] = useState<SystemParameters | null>(null);
    const [lambda, setLambda] = useState(0.1);
    const [highThreshold, setHighThreshold] = useState(0.5);
    const [mediumThreshold, setMediumThreshold] = useState(0.8);
    const [saving, setSaving] = useState(false);
    const [calculating, setCalculating] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);

    // Load parameters
    useEffect(() => {
        const loadParams = async () => {
            try {
                const data = await configApi.getParameters() as SystemParameters;
                setParameters(data);
                setLambda(data.lambda_param);
                setHighThreshold(data.high_threshold);
                setMediumThreshold(data.medium_threshold);
            } catch (error) {
                console.error('Failed to load parameters:', error);
            }
        };
        loadParams();
    }, []);

    // Track changes
    useEffect(() => {
        if (!parameters) return;
        setHasChanges(
            lambda !== parameters.lambda_param ||
            highThreshold !== parameters.high_threshold ||
            mediumThreshold !== parameters.medium_threshold
        );
    }, [lambda, highThreshold, mediumThreshold, parameters]);

    const handleSave = async () => {
        setSaving(true);
        try {
            await configApi.updateParameters({
                lambda_param: lambda,
                high_threshold: highThreshold,
                medium_threshold: mediumThreshold,
            });
            // Reload parameters
            const data = await configApi.getParameters() as SystemParameters;
            setParameters(data);
            setHasChanges(false);
        } catch (error) {
            console.error('Failed to save:', error);
        } finally {
            setSaving(false);
        }
    };

    const handleRecalculate = async () => {
        setCalculating(true);
        try {
            await handleSave(); // Save first
            // Ensure parameters are current before calculation
            await assessmentApi.calculate({ lambda_param: lambda });
        } catch (error) {
            console.error('Failed to recalculate:', error);
        } finally {
            setCalculating(false);
        }
    };

    const handleReset = () => {
        if (parameters) {
            setLambda(parameters.lambda_param);
            setHighThreshold(parameters.high_threshold);
            setMediumThreshold(parameters.medium_threshold);
        }
    };

    return (
        <div className="space-y-8 max-w-5xl mx-auto pb-10">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-orange-600 to-amber-500 bg-clip-text text-transparent flex items-center gap-3">
                        <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-xl shadow-sm">
                            <Icon icon="solar:settings-bold-duotone" className="w-8 h-8 text-orange-600" />
                        </div>
                        参数配置
                    </h2>
                    <p className="text-muted-foreground mt-2 text-lg">
                        调整系统核心计算参数与风险预警阈值
                    </p>
                </div>

                {hasChanges && (
                    <Badge variant="secondary" className="px-4 py-2 text-sm bg-orange-100 text-orange-700 hover:bg-orange-200 border-orange-200 animate-pulse shadow-sm">
                        <Icon icon="solar:pen-new-square-bold-duotone" className="w-4 h-4 mr-2" />
                        未保存的更改
                    </Badge>
                )}
            </div>

            {/* Lambda Parameter */}
            <Card className="border-white/40 bg-white/60 dark:bg-black/40 dark:border-white/10 backdrop-blur-xl shadow-xl hover:shadow-2xl transition-all duration-300 overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                    <Icon icon="solar:tuning-bold-duotone" className="w-32 h-32 text-primary translate-x-8 -translate-y-8" />
                </div>

                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-xl">
                        <Icon icon="solar:tuning-square-bold-duotone" className="w-6 h-6 text-primary" />
                        地理权重参数 (Lambda)
                    </CardTitle>
                    <CardDescription className="text-base">
                        控制地理距离权重与经济相似度权重的比例平衡
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-8 relative z-10">
                    <div className="space-y-6">
                        <div className="flex items-end justify-between">
                            <span className="text-sm font-medium text-muted-foreground">当前参数值</span>
                            <div className="flex items-baseline gap-1">
                                <span className="text-4xl font-bold text-primary tabular-nums tracking-tight">{lambda.toFixed(2)}</span>
                                <span className="text-sm text-muted-foreground">/ 1.00</span>
                            </div>
                        </div>

                        <div className="relative pt-2 pb-6">
                            <Slider
                                value={[lambda]}
                                onValueChange={(v) => setLambda(v[0])}
                                min={0}
                                max={1}
                                step={0.05}
                                className="w-full cursor-pointer py-4"
                            />
                            <div className="flex justify-between text-xs font-medium text-muted-foreground mt-2 absolute w-full -bottom-1">
                                <span className="flex flex-col items-start gap-1">
                                    <span className="h-2 w-0.5 bg-muted-foreground/30"></span>
                                    <span>纯经济权重 (0.0)</span>
                                </span>
                                <span className="flex flex-col items-center gap-1">
                                    <span className="h-2 w-0.5 bg-muted-foreground/30"></span>
                                    <span>均衡 (0.5)</span>
                                </span>
                                <span className="flex flex-col items-end gap-1">
                                    <span className="h-2 w-0.5 bg-muted-foreground/30"></span>
                                    <span>纯地理权重 (1.0)</span>
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-orange-50/80 dark:bg-orange-950/20 border border-orange-100 dark:border-orange-900/50 rounded-xl p-5 flex items-start gap-4 shadow-sm backdrop-blur-sm">
                        <div className="p-2 bg-white dark:bg-white/10 rounded-full shadow-sm shrink-0">
                            <Icon icon="solar:info-circle-bold-duotone" className="w-5 h-5 text-orange-600" />
                        </div>
                        <div className="text-sm text-muted-foreground leading-relaxed">
                            <p className="font-semibold text-orange-900 dark:text-orange-100 mb-1">计算公式</p>
                            <div className="bg-black/5 dark:bg-white/10 px-3 py-1.5 rounded-lg text-orange-700 dark:text-orange-300 w-fit mb-2 overflow-x-auto">
                                <ReactMarkdown
                                    remarkPlugins={[remarkMath]}
                                    rehypePlugins={[rehypeKatex]}
                                    components={{
                                        p: ({ children }) => <span className="font-serif">{children}</span>
                                    }}
                                >
                                    {`$w_{ij} = \\lambda W_{ij}^g + (1 - \\lambda) W_{ij}^e$`}
                                </ReactMarkdown>
                            </div>
                            <p>
                                <strong>Lambda</strong> 越大，地理距离对权重的影响越强；反之，经济相似度的影响越强。
                                根据技术说明书建议，默认推荐值为 <strong className="text-orange-600">0.1</strong>。
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Alert Thresholds */}
            <Card className="border-white/40 bg-white/60 dark:bg-black/40 dark:border-white/10 backdrop-blur-xl shadow-xl hover:shadow-2xl transition-all duration-300 overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                    <Icon icon="solar:shield-warning-bold-duotone" className="w-32 h-32 text-amber-500 translate-x-8 -translate-y-8" />
                </div>

                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-xl">
                        <Icon icon="solar:shield-warning-bold-duotone" className="w-6 h-6 text-amber-500" />
                        预警阈值配置 (备用)
                    </CardTitle>
                    <CardDescription className="text-base">
                        设置风险等级判定的备用阈值（仅在历史数据不足时使用）
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-10 relative z-10">

                    {/* Dynamic Logic Explanation */}
                    <div className="bg-amber-50/80 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/50 rounded-xl p-5 flex items-start gap-4 shadow-sm backdrop-blur-sm">
                        <div className="p-2 bg-white dark:bg-white/10 rounded-full shadow-sm shrink-0">
                            <Icon icon="solar:info-circle-bold-duotone" className="w-5 h-5 text-amber-600" />
                        </div>
                        <div className="text-sm text-muted-foreground leading-relaxed space-y-2">
                            <p className="font-semibold text-amber-900 dark:text-amber-100">
                                动态风险判定规则（优先生效）
                            </p>
                            <p>
                                系统默认采用<strong>历史分位法</strong>动态计算风险阈值：
                            </p>
                            <ul className="list-disc pl-5 space-y-1 text-xs">
                                <li>
                                    <span className="font-semibold text-red-600 dark:text-red-400">高风险</span>：MI指数 &lt; 下四分位数 (Q25)
                                    <span className="opacity-70 ml-1">(低于历史25%水平)</span>
                                </li>
                                <li>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">中风险</span>：Q25 &le; MI指数 &le; 上四分位数 (Q75)
                                    <span className="opacity-70 ml-1">(处于历史中间水平)</span>
                                </li>
                                <li>
                                    <span className="font-semibold text-green-600 dark:text-green-400">低风险</span>：MI指数 &gt; 上四分位数 (Q75)
                                    <span className="opacity-70 ml-1">(高于历史75%水平)</span>
                                </li>
                            </ul>
                            <p className="mt-2 text-xs opacity-80 border-t border-amber-200/50 pt-2">
                                * 当历史数据不足4条时，系统将自动降级使用下方配置的固定阈值。
                            </p>
                        </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-10">
                        {/* High Risk Threshold */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="w-3 h-3 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)] animate-pulse" />
                                    <span className="font-semibold text-foreground">备用高风险阈值</span>
                                </div>
                                <span className="text-2xl font-bold text-red-500 bg-red-50 dark:bg-red-900/20 px-3 py-1 rounded-lg border border-red-100 transition-all">
                                    {highThreshold.toFixed(2)}
                                </span>
                            </div>

                            <Slider
                                value={[highThreshold]}
                                onValueChange={(v) => setHighThreshold(v[0])}
                                min={0}
                                max={mediumThreshold - 0.05}
                                step={0.05}
                                className="w-full"
                            />
                            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                                <Icon icon="solar:danger-circle-bold" className="w-3.5 h-3.5" />
                                MI指数低于此值将被标记为高风险
                            </p>
                        </div>

                        {/* Medium Risk Threshold */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="w-3 h-3 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
                                    <span className="font-semibold text-foreground">备用中风险阈值</span>
                                </div>
                                <span className="text-2xl font-bold text-amber-500 bg-amber-50 dark:bg-amber-900/20 px-3 py-1 rounded-lg border border-amber-100 transition-all">
                                    {mediumThreshold.toFixed(2)}
                                </span>
                            </div>

                            <Slider
                                value={[mediumThreshold]}
                                onValueChange={(v) => setMediumThreshold(v[0])}
                                min={highThreshold + 0.05}
                                max={2}
                                step={0.05}
                                className="w-full"
                            />
                            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                                <Icon icon="solar:info-square-bold" className="w-3.5 h-3.5" />
                                高于此值为低风险区间
                            </p>
                        </div>
                    </div>

                    <Separator className="bg-gradient-to-r from-transparent via-border to-transparent" />

                    {/* Visual Scale */}
                    <div>
                        <p className="text-sm font-medium mb-4 flex items-center gap-2 text-muted-foreground">
                            <Icon icon="solar:eye-bold-duotone" className="w-4 h-4" />
                            备用阈值效果预览
                        </p>
                        <div className="flex h-12 rounded-xl overflow-hidden shadow-inner ring-1 ring-black/5 dark:ring-white/10 relative">
                            {/* Overlay Gradient for Glass effect */}
                            <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent pointer-events-none z-10" />

                            <div
                                className="bg-red-500 flex flex-col items-center justify-center text-white text-xs font-bold transition-all duration-300 ease-out hover:bg-red-600 relative group"
                                style={{ width: `${(highThreshold / 2) * 100}%` }}
                            >
                                <span className="z-10 relative drop-shadow-md">高风险</span>
                                <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20" />
                            </div>

                            <div
                                className="bg-amber-500 flex flex-col items-center justify-center text-white text-xs font-bold transition-all duration-300 ease-out hover:bg-amber-600 relative group"
                                style={{ width: `${((mediumThreshold - highThreshold) / 2) * 100}%` }}
                            >
                                <span className="z-10 relative drop-shadow-md">中风险</span>
                                <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20" />
                            </div>

                            <div
                                className="bg-green-500 flex flex-col items-center justify-center text-white text-xs font-bold flex-1 transition-all duration-300 ease-out hover:bg-green-600 relative group"
                            >
                                <span className="z-10 relative drop-shadow-md">低风险</span>
                                <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20" />
                            </div>
                        </div>

                        <div className="flex justify-between text-xs font-mono text-muted-foreground mt-2 px-1">
                            <span>0.00</span>
                            <span className="text-red-500 font-bold">{highThreshold.toFixed(2)}</span>
                            <span className="text-amber-500 font-bold">{mediumThreshold.toFixed(2)}</span>
                            <span>2.00+</span>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Commodity Categories */}
            <Card className="border-white/40 bg-white/60 dark:bg-black/40 dark:border-white/10 backdrop-blur-xl shadow-lg">
                <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                        <Icon icon="solar:cart-large-4-bold-duotone" className="w-5 h-5 text-muted-foreground" />
                        监测商品类别
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-wrap gap-2">
                        {parameters?.commodity_categories.map((category, index) => (
                            <Badge key={index} variant="secondary" className="px-3 py-1.5 text-sm bg-white/50 hover:bg-white border border-black/5 shadow-sm transition-all hover:-translate-y-0.5">
                                {category}
                            </Badge>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* Action Buttons */}
            <div className="sticky bottom-4 z-50 flex items-center justify-end gap-4 pt-4">
                <div className="bg-white/80 dark:bg-black/80 backdrop-blur-xl p-2 rounded-2xl shadow-2xl border border-white/20 flex gap-3">
                    <Button
                        variant="ghost"
                        onClick={handleReset}
                        disabled={!hasChanges}
                        className="hover:bg-red-50 hover:text-red-600 transition-colors"
                    >
                        <Icon icon="solar:restart-bold-duotone" className="w-5 h-5 mr-2" />
                        重置更改
                    </Button>

                    <div className="w-px bg-border my-1" />

                    <Button
                        variant="ghost"
                        onClick={handleSave}
                        disabled={!hasChanges || saving}
                        className="text-primary hover:text-primary hover:bg-orange-50"
                    >
                        <Icon icon="solar:disk-bold-duotone" className="w-5 h-5 mr-2" />
                        {saving ? '保存中...' : '仅保存'}
                    </Button>

                    <Button
                        onClick={handleRecalculate}
                        disabled={calculating}
                        className="bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white shadow-lg shadow-orange-500/25 border-none"
                    >
                        <Icon icon="solar:refresh-circle-bold-duotone" className={`w-5 h-5 mr-2 ${calculating ? 'animate-spin' : ''}`} />
                        {calculating ? '正在计算...' : '保存并重新计算'}
                    </Button>
                </div>
            </div>
        </div>
    );
}
