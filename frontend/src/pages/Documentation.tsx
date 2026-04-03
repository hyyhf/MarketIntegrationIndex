import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { motion, useScroll, useSpring } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Icon } from '@iconify/react';

// --- Markdown Content ---
const markdownContent = `
# 市场一体化评估预警系统

**核心技术文档**

欢迎使用市场一体化评估预警系统。本项目基于高精度经济学模型（相对价格方差法），结合空间经济地理权重矩阵，实时监测区域市场整合程度，为构建全国统一大市场提供科学决策支持。

## 核心功能

系统包含四大核心模块，旨在提供全方位的市场监测能力：

### 1. 仪表盘 (Dashboard)
- **全景概览**: 实时展示各省份的市场一体化指数排名与分布，通过可视化图表直观呈现。
- **动态地图**: 基于 L7 地理空间引擎，直观呈现区域市场的风险热力图与空间关联。
- **关键指标**: 自动计算并展示监测省份覆盖率、平均由于一体化指数等关键 KPI。

### 2. 市场分析 (Market Analysis)
- **趋势追踪**: 深度分析特定区域（如长三角、京津冀）一体化指数的历史走势。
- **相对价格方差**: 深入剖析不同商品类别（如食品、日用品）在区域间的价格差异结构。
- **实时计算**: 支持上传最新 CSV 数据，毫秒级生成分析报告，无需等待。

### 3. 风险预警 (Risk Warning)
- **智能监控**: 自动识别市场分割风险较高的区域（高风险、中风险、低风险）。
- **阈值告警**: 当一体化指数低于预设阈值（如 < 5.0）或波动异常时，系统自动发出视觉警报。

### 4. 数据管理 (Data Management)
- **数据录入**: 支持批量导入各省份的商品价格指数、GDP、人口等基础数据。
- **数据清洗**: 内置异常值检测与自动纠错机制，确保模型输入数据的准确性。

## 算法原理

本系统的核心在于计算 **市场一体化指数 (Market Integration Index)**。该指数基于改进的相对价格方差法构建，创新性地引入了 **空间经济地理权重矩阵**。

### 1. 相对价格差异
首先，计算两个地区 $i$ 和 $j$ 在时间 $t$ 关于商品 $k$ 的相对价格一阶差分绝对值 $\\Delta Q_{ijk}$，以消除固定效应：

$$
\\Delta Q_{ijk} = | \\ln(\\frac{P_{it}^k}{P_{jt}^k}) - \\ln(\\frac{P_{i,t-1}^k}{P_{j,t-1}^k}) |
$$

### 2. 去均值处理
为了消除商品 $k$ 特有的冲击（如全国性的供需变化），减去该商品在所有地区对组合中的平均价格差异 $\\overline{Q}_k$：

$$
q_{ijk} = \\Delta Q_{ijk} - \\overline{Q}_k
$$

### 3. 相对价格方差
计算地区 $i$ 和 $j$ 之间所有 $K$ 类商品的相对价格波动方差 $Var_{ij}$。该值越大，表示市场分割越严重：

$$
Var_{ij} = \\frac{1}{K-1} \\sum_{k=1}^{K} (q_{ijk} - \\overline{q}_{ij})^2
$$

### 4. 综合空间权重
传统的权重仅考虑地理距离，本系统引入 **动态经济权重** 进行修正：

**地理距离权重** $W_{ij}^g$（基于球面距离倒数平方）：
$$
W_{ij}^g = \\frac{1 / (d_{ij}^g)^2}{\\sum_{j} 1 / (d_{ij}^g)^2}
$$

**动态经济权重** $W_{ij}^e$（基于人均 GDP 差值）：
$$
d_{ij}^e = \\frac{1}{|\\overline{GDP}_i - \\overline{GDP}_j| + 1}
$$
$$
W_{ij}^e = \\frac{1/(d_{ij}^e)^2}{\\sum_{j} 1/(d_{ij}^e)^2}
$$

**综合权重** $w_{ij}$：
$$
w_{ij} = \\lambda W_{ij}^g + (1 - \\lambda) W_{ij}^e
$$

### 5. 市场一体化指数
最终，市场一体化指数 $MI_i$ 为市场分割指数 $Seg_i$ 的倒数：

$$
Seg_i = \\sum_{j \\neq i} w_{ij} Var_{ij}
$$
$$
MI_i = \\frac{1}{Seg_i}
$$

## 技术架构

系统采用现代化的前后端分离架构，确保高性能与可扩展性。

| 层次 | 技术栈 | 说明 |
| :--- | :--- | :--- |
| **前端** | React 19, TypeScript | 组件化开发，类型安全 |
| **样式** | Tailwind CSS v4 | 原子化 CSS，极致的开发体验 |
| **可视化** | AntV L7, ECharts | 高性能地图与图表渲染 |
| **后端** | FastAPI (Python) | 高性能异步 Web 框架 |
| **计算** | NumPy, Pandas | 科学计算与数据处理 |
| **数据库** | SQLite / PostgreSQL | 数据持久化存储 |

---
*文档更新于 2026年3月10日*
`;

// --- Utility Components ---

const TocItem = ({ level, id, children, activeId, onClick }: any) => {
    const isActive = activeId === id;

    return (
        <motion.li
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className={cn(
                "relative group cursor-pointer list-none py-1.5 transition-all duration-300",
                level === 1 ? "hidden" : "", // Hide H1 from TOC if needed
                level === 2 ? "pl-0 mt-4 font-semibold text-sm" : "pl-4 text-xs"
            )}
            onClick={(e) => onClick(e, id)}
        >
            <div className="flex items-center gap-2">
                {isActive && (
                    <motion.div
                        layoutId="active-toc-indicator"
                        className="absolute -left-3 w-1 h-4 bg-orange-500 rounded-full"
                    />
                )}
                <span className={cn(
                    "transition-colors duration-200 block truncate",
                    isActive
                        ? "text-orange-600 dark:text-orange-400 font-medium"
                        : "text-muted-foreground group-hover:text-foreground"
                )}>
                    {children}
                </span>
            </div>
        </motion.li>
    );
};

// --- Main Component ---

// Helper to generate consistent IDs for headings (preserves Chinese characters)
const generateId = (text: string) => {
    if (!text) return '';
    return String(text)
        .replace(/\*\*(.*?)\*\*/g, '$1') // remove bold formatting
        .replace(/\*(.*?)\*/g, '$1')     // remove italic formatting
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // remove links
        .trim()
        .replace(/\s+/g, '-')
        .toLowerCase();
};

// --- Main Component ---

export default function Documentation() {
    // Extract headings for TOC - using useMemo to avoid effect state updates
    const headings = React.useMemo(() => {
        const lines = markdownContent.split('\n');
        const extractedHeadings: { id: string; text: string; level: number }[] = [];

        lines.forEach((line) => {
            const match = line.match(/^(#{1,3})\s+(.*)$/);
            if (match) {
                const level = match[1].length;
                const text = match[2];
                // Use consistent ID generation
                const id = generateId(text);
                // Clean text for display
                const displayText = text.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1');
                extractedHeadings.push({ id, text: displayText, level });
            }
        });
        return extractedHeadings;
    }, []);

    const [activeId, setActiveId] = useState<string>('');
    const { scrollYProgress } = useScroll();
    const scaleX = useSpring(scrollYProgress, {
        stiffness: 100,
        damping: 30,
        restDelta: 0.001
    });

    // Intersection Observer for Active TOC
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        setActiveId(entry.target.id);
                    }
                });
            },
            // Adjusted rootMargin to better detect headers near the top of the viewport
            // Trigger when the header enters the top 20% of the screen
            { rootMargin: '0px 0px -80% 0px' }
        );

        headings.forEach(({ id }) => {
            const element = document.getElementById(id);
            if (element) observer.observe(element);
        });

        return () => observer.disconnect();
    }, [headings]);

    const handleScrollTo = (e: React.MouseEvent, id: string) => {
        e.preventDefault();
        const element = document.getElementById(id);
        if (element) {
            // Offset for fixed header if necessary, but scrollIntoView usually handles it. 
            // Adding scroll-margin-top in CSS is better.
            element.scrollIntoView({ behavior: 'smooth', block: 'start' });
            // Immediate feedback
            setActiveId(id);
        }
    };

    // Custom Markdown Components
    const MarkdownComponents = {
        h1: ({ node, children, ...props }: any) => {
            const id = generateId(String(children));
            return <h1 id={id} className="scroll-mt-32 text-4xl font-extrabold tracking-tight lg:text-5xl mt-12 mb-8 bg-clip-text text-transparent bg-gradient-to-r from-orange-600 to-amber-600 dark:from-orange-400 dark:to-amber-400" {...props}>{children}</h1>;
        },
        h2: ({ node, children, ...props }: any) => {
            const id = generateId(String(children));
            return (
                <div className="group flex items-center gap-2 mt-16 mb-4 border-b border-border/40 pb-2">
                    <h2 id={id} className="scroll-mt-32 text-2xl font-bold tracking-tight first:mt-0" {...props}>{children}</h2>
                    <a href={`#${id}`} onClick={(e) => handleScrollTo(e, id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-orange-500">
                        <Icon icon="solar:link-bold" className="w-5 h-5" />
                    </a>
                </div>
            );
        },
        h3: ({ node, children, ...props }: any) => {
            const id = generateId(String(children));
            return <h3 id={id} className="scroll-mt-32 text-xl font-semibold tracking-tight mt-8 mb-4 flex items-center" {...props}>
                <span className="w-2 h-2 rounded-full bg-orange-500 mr-3 inline-block"></span>
                {children}
            </h3>;
        },
        code: ({ node, inline, className, children, ...props }: any) => {
            const match = /language-(\w+)/.exec(className || '');
            return !inline ? (
                <div className="relative group my-6 overflow-hidden rounded-xl border border-border/50 bg-zinc-950/5 dark:bg-zinc-900/50 backdrop-blur-sm shadow-sm ring-1 ring-inset ring-white/10">
                    {match && (
                        <div className="flex items-center justify-between px-4 py-2 border-b border-white/5 bg-white/5">
                            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{match[1]}</span>
                            <div className="flex gap-1.5">
                                <div className="w-2 h-2 rounded-full bg-red-400/20" />
                                <div className="w-2 h-2 rounded-full bg-yellow-400/20" />
                                <div className="w-2 h-2 rounded-full bg-green-400/20" />
                            </div>
                        </div>
                    )}
                    <pre className="!bg-transparent !p-4 overflow-x-auto text-sm">
                        <code className={className} {...props}>{children}</code>
                    </pre>
                </div>
            ) : (
                <code className="relative rounded bg-orange-100/50 dark:bg-orange-500/10 px-[0.3rem] py-[0.2rem] font-mono text-sm font-semibold text-orange-600 dark:text-orange-400 ring-1 ring-inset ring-orange-500/20" {...props}>
                    {children}
                </code>
            );
        },
        blockquote: ({ node, children, ...props }: any) => (
            <blockquote className="mt-6 border-l-4 border-orange-500 pl-6 italic text-muted-foreground bg-orange-50/50 dark:bg-orange-950/10 py-4 rounded-r-lg" {...props}>
                {children}
            </blockquote>
        ),
        table: ({ children, ...props }: any) => (
            <div className="my-6 w-full overflow-y-auto rounded-lg border border-border/50 shadow-sm">
                <table className="w-full text-sm text-left border-collapse" {...props}>{children}</table>
            </div>
        ),
        thead: ({ children, ...props }: any) => (
            <thead className="bg-muted/50 font-medium text-muted-foreground border-b border-border/50" {...props}>{children}</thead>
        ),
        tbody: ({ children, ...props }: any) => (
            <tbody className="divide-y divide-border/50 bg-card/50" {...props}>{children}</tbody>
        ),
        tr: ({ children, ...props }: any) => (
            <tr className="transition-colors hover:bg-muted/50" {...props}>{children}</tr>
        ),
        th: ({ children, ...props }: any) => (
            <th className="px-4 py-3 align-middle font-semibold [&:has([role=checkbox])]:pr-0 border-r border-border/30 last:border-r-0" {...props}>{children}</th>
        ),
        td: ({ children, ...props }: any) => (
            <td className="px-4 py-3 align-middle [&:has([role=checkbox])]:pr-0 border-r border-border/30 last:border-r-0" {...props}>{children}</td>
        ),
    };

    return (
        <div className="min-h-screen bg-transparent relative selection:bg-orange-100 selection:text-orange-900 dark:selection:bg-orange-900/30 dark:selection:text-orange-100">
            {/* Ambient Background Effects */}
            <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
                <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-orange-500/10 dark:bg-orange-500/5 rounded-full blur-[100px] opacity-70" />
                <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] bg-amber-500/10 dark:bg-amber-500/5 rounded-full blur-[80px] opacity-60" />
            </div>

            {/* Reading Progress Bar */}
            <motion.div
                className="fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-400 to-amber-600 origin-left z-50"
                style={{ scaleX }}
            />

            <div className="container mx-auto px-6 py-12 lg:flex lg:gap-12 relative max-w-7xl">

                {/* Main Content Column */}
                <main className="lg:w-3/4 min-w-0">
                    {/* Hero Header */}
                    <div className="mb-16 relative">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5 }}
                        >
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-100/50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 text-xs font-semibold mb-4 border border-orange-200 dark:border-orange-800">
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
                                </span>
                                技术文档 v1.0
                            </div>
                            <h1 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tight text-foreground mb-6">
                                市场一体化<br />
                                <span className="bg-clip-text text-transparent bg-gradient-to-r from-orange-500 to-amber-500">
                                    评估预警系统
                                </span>
                            </h1>
                            <p className="text-xl text-muted-foreground leading-relaxed max-w-2xl">
                                深度解析全域空间权重融合算法，构建区域协调发展数字化基石。
                                包含完整的系统架构、核心算法与数据模型说明。
                            </p>
                        </motion.div>
                    </div>

                    {/* Markdown Renderer */}
                    <article className="prose prose-slate dark:prose-invert max-w-none 
                        prose-p:text-muted-foreground prose-p:text-base prose-p:leading-7 
                        prose-li:text-muted-foreground
                        prose-img:rounded-xl prose-img:shadow-lg prose-img:border prose-img:border-border/50
                        ">
                        <ReactMarkdown
                            remarkPlugins={[remarkMath, remarkGfm]}
                            rehypePlugins={[rehypeKatex]}
                            components={MarkdownComponents}
                        >
                            {markdownContent.replace(/^#\s.*$/m, '')}
                        </ReactMarkdown>
                    </article>

                    {/* Footer Area */}
                    <div className="mt-20 pt-8 border-t border-border/50 flex justify-between text-sm text-muted-foreground">
                        <span>© 2026 Market Integration System. All rights reserved.</span>
                        <div className="flex gap-4">
                            <a href="#" className="hover:text-foreground transition-colors">反馈建议</a>
                            <a href="#" className="hover:text-foreground transition-colors">联系支持</a>
                        </div>
                    </div>
                </main>

                {/* Sticky Sidebar Navigation */}
                <aside className="hidden lg:block lg:w-1/4 relative">
                    <div className="sticky top-12 max-h-[calc(100vh-6rem)] overflow-y-auto pr-4 scrollbar-hide">
                        <div className="bg-card/30 backdrop-blur-md rounded-2xl border border-border/40 p-6 shadow-sm m-1">
                            <div className="flex items-center gap-2 mb-4 font-bold text-foreground/80">
                                <Icon icon="solar:list-bold-duotone" className="text-orange-500 w-5 h-5" />
                                目录导航
                            </div>
                            <nav>
                                <ul className="space-y-0.5">
                                    {headings.map((heading) => (
                                        <TocItem
                                            key={heading.id}
                                            activeId={activeId}
                                            {...heading}
                                            onClick={handleScrollTo}
                                        >
                                            {heading.text}
                                        </TocItem>
                                    ))}
                                </ul>
                            </nav>

                        </div>
                    </div>
                </aside>
            </div>

            {/* Mobile TOC Floating Button (Visible on sm/md) */}
            <div className="lg:hidden fixed bottom-6 right-6 z-50">
                <button className="h-12 w-12 rounded-full bg-orange-500 text-white shadow-lg shadow-orange-500/30 flex items-center justify-center">
                    <Icon icon="solar:list-bold" className="w-6 h-6" />
                </button>
            </div>
        </div>
    );
}
