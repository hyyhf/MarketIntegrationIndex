import { useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const navItems = [
    { path: '/', icon: 'solar:widget-5-bold-duotone', label: '仪表盘' },
    { path: '/analysis', icon: 'solar:chart-2-bold-duotone', label: '市场分析' },
    { path: '/alerts', icon: 'solar:shield-warning-bold-duotone', label: '风险预警' },
    { path: '/data', icon: 'solar:database-bold-duotone', label: '数据管理' },
    { path: '/settings', icon: 'solar:settings-bold-duotone', label: '参数配置' },
    { path: '/docs', icon: 'solar:file-text-bold-duotone', label: '文档说明' },
];

export default function AppLayout() {
    const [collapsed, setCollapsed] = useState(false);
    // Initialize theme from localStorage or default to dark
    const [darkMode, setDarkMode] = useState(() => {
        if (typeof window !== 'undefined') {
            const savedTheme = localStorage.getItem('theme');
            if (savedTheme) {
                return savedTheme === 'dark';
            }
            // Check system preference, otherwise default to dark
            return window.matchMedia('(prefers-color-scheme: dark)').matches || true;
        }
        return true;
    });
    const location = useLocation();

    // Sync theme to DOM
    useState(() => {
        // We use a layout effect-like pattern here by running this before paint effectively
        // but inside standard render flow for immediate class application prevents flash
        if (typeof window !== 'undefined') {
            if (darkMode) {
                document.documentElement.classList.add('dark');
            } else {
                document.documentElement.classList.remove('dark');
            }
        }
    });

    const toggleDarkMode = () => {
        const newMode = !darkMode;
        setDarkMode(newMode);
        if (typeof window !== 'undefined') {
            localStorage.setItem('theme', newMode ? 'dark' : 'light');
            if (newMode) {
                document.documentElement.classList.add('dark');
            } else {
                document.documentElement.classList.remove('dark');
            }
        }
    };

    return (
        <TooltipProvider>
            <div className="flex h-screen overflow-hidden bg-background text-foreground">
                {/* Sidebar */}
                <aside
                    className={cn(
                        "relative flex flex-col border-r border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] z-50",
                        collapsed ? "w-[72px]" : "w-64"
                    )}
                >
                    {/* Logo Area */}
                    <div className="flex h-16 items-center px-4 mb-2">
                        <div className="flex items-center gap-3 overflow-hidden">
                            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
                                <Icon icon="solar:graph-new-up-bold-duotone" className="w-6 h-6 text-white" />
                            </div>
                            <div className={cn(
                                "flex flex-col transition-opacity duration-300",
                                collapsed ? "opacity-0 w-0" : "opacity-100"
                            )}>
                                <span className="font-bold text-base leading-none tracking-tight">市场一体化</span>
                                <span className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">评估预警系统</span>
                            </div>
                        </div>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 px-3 space-y-1 overflow-y-auto py-4">
                        {navItems.map((item) => {
                            const isActive = location.pathname === item.path;
                            return (
                                <Tooltip key={item.path} delayDuration={0}>
                                    <TooltipTrigger asChild>
                                        <NavLink
                                            to={item.path}
                                            className={cn(
                                                "relative flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group overflow-hidden",
                                                isActive
                                                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                                                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                                            )}
                                        >
                                            <Icon icon={item.icon} className="w-6 h-6 flex-shrink-0 transition-transform group-hover:scale-110" />
                                            <span className={cn(
                                                "font-medium text-sm transition-all duration-300 whitespace-nowrap",
                                                collapsed ? "opacity-0 translate-x-4" : "opacity-100 translate-x-0"
                                            )}>
                                                {item.label}
                                            </span>

                                            {/* Active Indicator Glow */}
                                            {isActive && (
                                                <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-white/20 to-transparent pointer-events-none" />
                                            )}
                                        </NavLink>
                                    </TooltipTrigger>
                                    {collapsed && (
                                        <TooltipContent side="right" className="font-medium flex items-center gap-2">
                                            {item.label}
                                        </TooltipContent>
                                    )}
                                </Tooltip>
                            );
                        })}
                    </nav>

                    {/* Footer Controls */}
                    <div className="p-4 border-t border-border/50 space-y-2">
                        <button
                            onClick={toggleDarkMode}
                            className={cn(
                                "flex items-center justify-center w-full p-2 rounded-lg transition-colors hover:bg-muted/50 text-muted-foreground hover:text-foreground",
                                collapsed ? "" : "gap-3"
                            )}
                        >
                            <Icon icon={darkMode ? "solar:sun-bold-duotone" : "solar:moon-bold-duotone"} className="w-5 h-5" />
                            {!collapsed && (
                                <span className="text-sm font-medium">{darkMode ? '浅色模式' : '深色模式'}</span>
                            )}
                        </button>

                        <button
                            onClick={() => setCollapsed(!collapsed)}
                            className={cn(
                                "flex items-center justify-center w-full p-2 rounded-lg transition-colors hover:bg-muted/50 text-muted-foreground hover:text-foreground",
                                collapsed ? "" : "gap-3"
                            )}
                        >
                            <Icon icon={collapsed ? "solar:double-alt-arrow-right-bold-duotone" : "solar:double-alt-arrow-left-bold-duotone"} className="w-5 h-5" />
                            {!collapsed && (
                                <span className="text-sm font-medium">收起菜单</span>
                            )}
                        </button>
                    </div>
                </aside>

                {/* Main Content Area */}
                <main className="flex-1 flex flex-col h-screen overflow-hidden bg-background relative isolate">
                    {/* Background decorations */}
                    <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-orange-500/5 to-transparent -z-10 pointer-events-none" />

                    {/* Header */}
                    <header className="h-16 flex items-center justify-between px-8 border-b border-border/40 backdrop-blur-md bg-background/50 sticky top-0 z-40">
                        <div className="flex flex-col">
                            <h1 className="text-lg font-bold text-foreground tracking-tight">
                                {navItems.find(item => item.path === location.pathname)?.label || '仪表盘'}
                            </h1>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted/50 border border-border/50">
                                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                                <span className="text-xs font-medium text-muted-foreground">系统运行正常</span>
                            </div>
                        </div>
                    </header>

                    {/* Scrollable Content */}
                    <div className="flex-1 overflow-auto p-8 relative">
                        <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <Outlet />
                        </div>
                    </div>
                </main>
            </div>
        </TooltipProvider>
    );
}
