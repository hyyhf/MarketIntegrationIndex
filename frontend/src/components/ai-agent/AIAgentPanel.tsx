import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Icon } from '@iconify/react';
import type { AlertStatistics } from '@/types';
import { XMarkdown } from '@ant-design/x-markdown';
import '@ant-design/x-markdown/themes/light.css';
import '@ant-design/x-markdown/themes/dark.css';

// 检测当前是否为深色模式
function useIsDarkMode() {
    const [isDark, setIsDark] = useState(() =>
        document.documentElement.classList.contains('dark')
    );

    useEffect(() => {
        const observer = new MutationObserver(() => {
            setIsDark(document.documentElement.classList.contains('dark'));
        });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    return isDark;
}

interface AIAgentPanelProps {
    year: number | null;
    statistics: AlertStatistics | null;
}

// 内容块类型
interface ContentBlock {
    id: string;
    type: 'text' | 'tool';
    content?: string;
    isStreaming?: boolean;
    toolId?: string;
    toolName?: string;
    toolArgs?: Record<string, unknown>;
    toolStatus?: 'calling' | 'completed' | 'error';
    toolResult?: string;
}

// 预设问题列表
const PRESET_QUESTIONS = [
    { id: 'high_risk', label: '高风险省份原因分析', query: '分析当前高风险省份产生风险的原因，哪些商品类别导致了市场分割？' },
    { id: 'category', label: '商品类别分析', query: '哪些商品类别的价格波动最大？这些波动对市场一体化有什么影响？' },
    { id: 'recommendation', label: '改善建议', query: '针对当前的市场分割情况，请给出具体的改善建议。' },
];

export default function AIAgentPanel({ year, statistics }: AIAgentPanelProps) {
    const isDarkMode = useIsDarkMode();
    const markdownTheme = isDarkMode ? 'x-markdown-dark' : 'x-markdown-light';

    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [blocks, setBlocks] = useState<ContentBlock[]>([]);
    const [selectedQuestion, setSelectedQuestion] = useState<string | null>(null);
    const [customQuery, setCustomQuery] = useState('');
    const outputRef = useRef<HTMLDivElement>(null);

    const statsInfo = statistics ? `${year}年 | 高风险: ${statistics.high_count}个省份` : '';

    // 自动滚动到底部
    useEffect(() => {
        if (outputRef.current) {
            outputRef.current.scrollTop = outputRef.current.scrollHeight;
        }
    }, [blocks]);

    const handleAnalyze = async (query: string) => {
        if (!query.trim() || isAnalyzing) return;

        setIsAnalyzing(true);
        setBlocks([]);

        try {
            const response = await fetch('/api/v1/ai-agent/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query, year }),
            });

            if (!response.ok) throw new Error('分析请求失败');

            const reader = response.body?.getReader();
            const decoder = new TextDecoder();
            if (!reader) throw new Error('无法读取响应流');

            // 用于去重的集合
            const seenToolIds = new Set<string>();

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value, { stream: true });
                const lines = chunk.split('\n');

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        const data = line.slice(6);
                        if (data === '[DONE]') {
                            setBlocks(prev => prev.map(b =>
                                b.type === 'text' ? { ...b, isStreaming: false } : b
                            ));
                            break;
                        }
                        try {
                            const event = JSON.parse(data);

                            if (event.type === 'token') {
                                setBlocks(prev => {
                                    const lastBlock = prev[prev.length - 1];
                                    if (lastBlock && lastBlock.type === 'text') {
                                        return prev.map((b, i) =>
                                            i === prev.length - 1
                                                ? { ...b, content: (b.content || '') + event.content, isStreaming: true }
                                                : b
                                        );
                                    } else {
                                        return [...prev, {
                                            id: Date.now().toString() + Math.random(),
                                            type: 'text' as const,
                                            content: event.content,
                                            isStreaming: true
                                        }];
                                    }
                                });
                            } else if (event.type === 'tool_call') {
                                const toolId = event.id;
                                if (toolId && seenToolIds.has(toolId)) continue;
                                if (toolId) seenToolIds.add(toolId);

                                setBlocks(prev => {
                                    const blocksWithToolCall = prev.map(b =>
                                        b.type === 'text' ? { ...b, isStreaming: false } : b
                                    );
                                    return [...blocksWithToolCall, {
                                        id: toolId || (Date.now().toString() + Math.random()),
                                        type: 'tool' as const,
                                        toolId: toolId,
                                        toolName: event.name || 'analyze_risk_factors',
                                        toolArgs: event.args,
                                        toolStatus: 'calling' as const
                                    }];
                                });
                            } else if (event.type === 'tool_result') {
                                setBlocks(prev => prev.map(b => {
                                    if (b.type === 'tool' && b.toolStatus === 'calling') {
                                        if (event.id && b.toolId === event.id) {
                                            return { ...b, toolStatus: 'completed' as const, toolResult: event.content };
                                        }
                                        if (!event.id) {
                                            return { ...b, toolStatus: 'completed' as const, toolResult: event.content };
                                        }
                                    }
                                    return b;
                                }));
                            } else if (event.type === 'error') {
                                setBlocks(prev => {
                                    const lastBlock = prev[prev.length - 1];
                                    if (lastBlock && lastBlock.type === 'text') {
                                        return prev.map((b, i) =>
                                            i === prev.length - 1
                                                ? { ...b, content: (b.content || '') + `\n\n**错误**: ${event.content}`, isStreaming: false }
                                                : b
                                        );
                                    } else {
                                        return [...prev, {
                                            id: Date.now().toString() + Math.random(),
                                            type: 'text' as const,
                                            content: `**错误**: ${event.content}`,
                                            isStreaming: false
                                        }];
                                    }
                                });
                            }
                        } catch {
                            // 忽略解析错误
                        }
                    }
                }
            }
        } catch (error) {
            setBlocks(prev => [...prev, {
                id: Date.now().toString(),
                type: 'text',
                content: `**分析失败**: ${error instanceof Error ? error.message : '未知错误'}`,
                isStreaming: false
            }]);
        } finally {
            setIsAnalyzing(false);
            setBlocks(prev => prev.map(b =>
                b.type === 'text' ? { ...b, isStreaming: false } : b
            ));
        }
    };

    const handlePresetClick = (questionId: string) => {
        const question = PRESET_QUESTIONS.find(q => q.id === questionId);
        if (question) {
            setSelectedQuestion(questionId);
            setCustomQuery('');
            handleAnalyze(question.query);
        }
    };

    const handleCustomSubmit = () => {
        if (customQuery.trim()) {
            setSelectedQuestion(null);
            handleAnalyze(customQuery);
        }
    };

    return (
        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent backdrop-blur-sm shadow-sm">
            <CardHeader className="pb-4 border-b border-primary/10">
                <CardTitle className="flex items-center gap-3 text-xl">
                    <div className="p-2.5 bg-gradient-to-br from-primary/20 to-primary/5 rounded-xl border border-primary/10 shadow-inner">
                        <Icon icon="solar:magic-stick-3-bold-duotone" className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1">
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-primary/70 block">
                            市场分析AI智能体
                        </span>
                        <span className="text-xs font-normal text-muted-foreground block mt-0.5">
                            基于LLM的深度市场分析
                        </span>
                    </div>
                    {statsInfo && (
                        <span className="text-xs font-normal text-muted-foreground bg-muted/50 px-2 py-1 rounded-lg">
                            {statsInfo}
                        </span>
                    )}
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
                {/* 预设问题区 */}
                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground/80">
                        <Icon icon="solar:stars-minimalistic-bold-duotone" className="w-4 h-4 text-amber-500" />
                        <span>智能推荐分析维度</span>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                        {PRESET_QUESTIONS.map((q) => (
                            <Button
                                key={q.id}
                                variant={selectedQuestion === q.id ? "default" : "secondary"}
                                size="sm"
                                onClick={() => handlePresetClick(q.id)}
                                disabled={isAnalyzing}
                                className={`gap-2 px-4 py-4 rounded-xl transition-all duration-300 border
                                    ${selectedQuestion === q.id
                                        ? 'shadow-lg shadow-primary/20 border-primary'
                                        : 'bg-background hover:bg-muted border-border/40 hover:border-primary/30'}`}
                            >
                                <Icon
                                    icon={
                                        q.id === 'high_risk' ? 'solar:shield-warning-bold-duotone' :
                                            q.id === 'category' ? 'solar:chart-2-bold-duotone' :
                                                'solar:lightbulb-bolt-bold-duotone'
                                    }
                                    className={`w-4 h-4 ${selectedQuestion === q.id ? 'text-primary-foreground' : 'text-primary'}`}
                                />
                                {q.label}
                            </Button>
                        ))}
                    </div>
                </div>

                {/* 输出展示区 */}
                {(blocks.length > 0 || isAnalyzing) && (
                    <div
                        ref={outputRef}
                        className="relative p-5 bg-background/80 backdrop-blur border border-border/40 
                                 rounded-2xl min-h-[150px] max-h-[500px] overflow-y-auto space-y-4 shadow-inner"
                    >
                        {blocks.length === 0 && isAnalyzing && (
                            <div className="flex flex-col items-center justify-center py-10 gap-3 text-muted-foreground animate-in fade-in zoom-in duration-500">
                                <Icon icon="svg-spinners:wind-toy" className="w-10 h-10 text-primary/60" />
                                <span className="text-sm font-medium">AI 正在深入思考中...</span>
                            </div>
                        )}

                        {blocks.map((block) => {
                            if (block.type === 'text') {
                                return (
                                    <div key={block.id} className={`${markdownTheme} leading-relaxed`}>
                                        <XMarkdown
                                            content={block.content || ''}
                                            paragraphTag="div"
                                            streaming={{
                                                hasNextChunk: block.isStreaming ?? false,
                                                enableAnimation: true,
                                            }}
                                        />
                                    </div>
                                );
                            } else if (block.type === 'tool') {
                                return (
                                    <div key={block.id} className="my-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
                                        <div className={`rounded-xl border overflow-hidden transition-all duration-300
                                            ${block.toolStatus === 'calling'
                                                ? 'bg-primary/5 border-primary/20 shadow-[0_0_15px_-3px_rgba(var(--primary),0.1)]'
                                                : 'bg-muted/30 border-border/50'}`}>
                                            <div className="flex items-center gap-3 px-4 py-3 border-b border-border/10">
                                                <div className={`p-1.5 rounded-lg flex items-center justify-center
                                                    ${block.toolStatus === 'calling' ? 'bg-primary/10 text-primary' : 'bg-green-500/10 text-green-500'}`}>
                                                    <Icon
                                                        icon={block.toolStatus === 'calling' ? 'svg-spinners:pulse-2' : 'solar:check-circle-bold'}
                                                        className="w-4 h-4"
                                                    />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-semibold truncate">
                                                            调用工具: <span className="font-mono text-primary/80">{block.toolName}</span>
                                                        </span>
                                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-background border border-border/50 text-muted-foreground uppercase tracking-wider">
                                                            {block.toolStatus === 'calling' ? 'Running' : 'Completed'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="bg-background/50 text-xs font-mono">
                                                {block.toolArgs && Object.keys(block.toolArgs).length > 0 && (
                                                    <div className="px-4 py-2 border-b border-border/10 flex gap-2">
                                                        <span className="text-muted-foreground shrink-0">参数:</span>
                                                        <span className="text-foreground/80 truncate">{JSON.stringify(block.toolArgs)}</span>
                                                    </div>
                                                )}
                                                {block.toolResult && (
                                                    <details className="group">
                                                        <summary className="px-4 py-2 cursor-pointer hover:bg-primary/5 flex items-center gap-2 text-muted-foreground transition-colors select-none">
                                                            <Icon icon="solar:alt-arrow-right-linear" className="w-3 h-3 transition-transform group-open:rotate-90" />
                                                            <span>查看执行结果数据</span>
                                                        </summary>
                                                        <div className="px-4 py-3 bg-muted/30 border-t border-border/10 max-h-48 overflow-auto">
                                                            <pre className="whitespace-pre-wrap break-all text-muted-foreground/80">
                                                                {block.toolResult}
                                                            </pre>
                                                        </div>
                                                    </details>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            }
                            return null;
                        })}

                        {isAnalyzing && (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium animate-pulse">
                                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                                生成中...
                            </div>
                        )}
                    </div>
                )}

                {/* 自定义输入区 */}
                <div className="relative group">
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    <div className="w-3xl flex gap-2 relative z-10">
                        <input
                            type="text"
                            value={customQuery}
                            onChange={(e) => setCustomQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleCustomSubmit()}
                            placeholder="输入您的问题，例如：为什么食品类的市场分割程度这么高？"
                            disabled={isAnalyzing}
                            className="flex-1 px-5 py-3.5 bg-background border border-border/50 rounded-xl shadow-sm
                                     hover:border-primary/40 focus:border-primary focus:ring-4 focus:ring-primary/10 
                                     placeholder:text-muted-foreground/40 transition-all duration-300"
                        />
                        <Button
                            onClick={handleCustomSubmit}
                            disabled={isAnalyzing || !customQuery.trim()}
                            size="lg"
                            className={`rounded-xl px-6 font-medium shadow-lg shadow-primary/20 transition-all duration-300
                                ${isAnalyzing ? 'w-[120px]' : 'w-[100px]'}`}
                        >
                            {isAnalyzing ? (
                                <>
                                    <Icon icon="svg-spinners:3-dots-fade" className="w-5 h-5 mr-2" />
                                    分析中
                                </>
                            ) : (
                                <>
                                    <Icon icon="solar:plain-3-bold" className="w-5 h-5 mr-2" />
                                    发送
                                </>
                            )}
                        </Button>
                    </div>
                </div>

                {/* 底部提示 */}
                {!blocks.length && !isAnalyzing && (
                    <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground/60 border-t border-dashed border-border/40">
                        <Icon icon="solar:info-circle-linear" className="w-3.5 h-3.5" />
                        <span>AI生成内容仅供参考，请以实际数据为准</span>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
