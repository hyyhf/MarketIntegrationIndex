import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Icon } from '@iconify/react';

interface StatsCardProps {
    title: string;
    value: string | number;
    subtitle?: string;
    icon?: string;
    trend?: {
        value: number;
        direction: 'up' | 'down' | 'stable';
    };
    variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
    className?: string;
    children?: ReactNode;
}

const variantStyles = {
    default: 'from-zinc-50 to-zinc-100 dark:from-zinc-900 dark:to-zinc-800/50 border-zinc-200 dark:border-zinc-800',
    primary: 'from-orange-50 to-orange-100/50 dark:from-orange-950/30 dark:to-zinc-900 border-orange-200 dark:border-orange-900/50',
    success: 'from-emerald-50 to-emerald-100/50 dark:from-emerald-950/30 dark:to-zinc-900 border-emerald-200 dark:border-emerald-900/50',
    warning: 'from-amber-50 to-amber-100/50 dark:from-amber-950/30 dark:to-zinc-900 border-amber-200 dark:border-amber-900/50',
    danger: 'from-red-50 to-red-100/50 dark:from-red-950/30 dark:to-zinc-900 border-red-200 dark:border-red-900/50',
};

const iconColors = {
    default: 'text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800',
    primary: 'text-orange-500 dark:text-orange-400 bg-orange-100 dark:bg-orange-500/10',
    success: 'text-emerald-500 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-500/10',
    warning: 'text-amber-500 dark:text-amber-400 bg-amber-100 dark:bg-amber-500/10',
    danger: 'text-red-500 dark:text-red-400 bg-red-100 dark:bg-red-500/10',
};

const trendColors = {
    up: 'text-emerald-600 dark:text-emerald-400',
    down: 'text-red-600 dark:text-red-400',
    stable: 'text-zinc-500 dark:text-zinc-400',
};

const trendIcons = {
    up: 'solar:graph-up-bold',
    down: 'solar:graph-down-bold',
    stable: 'solar:minus-circle-bold',
};

export function StatsCard({
    title,
    value,
    subtitle,
    icon,
    trend,
    variant = 'default',
    className,
    children,
}: StatsCardProps) {
    return (
        <div
            className={cn(
                'relative overflow-hidden rounded-xl border p-6 transition-all duration-300 hover:shadow-lg bg-gradient-to-br',
                variantStyles[variant],
                className
            )}
        >
            <div className="flex items-start justify-between">
                <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground">{title}</p>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-bold tracking-tight text-foreground font-mono">
                            {value}
                        </span>
                    </div>
                </div>
                {icon && (
                    <div className={cn("p-2.5 rounded-xl", iconColors[variant])}>
                        <Icon icon={icon} className="w-6 h-6" />
                    </div>
                )}
            </div>

            {(trend || subtitle) && (
                <div className="mt-4 flex items-center gap-2 text-sm">
                    {trend && (
                        <span className={cn('flex items-center gap-1 font-medium', trendColors[trend.direction])}>
                            <Icon icon={trendIcons[trend.direction]} className="w-4 h-4" />
                            {trend.value > 0 ? '+' : ''}{trend.value}%
                        </span>
                    )}
                    {subtitle && (
                        <p className="text-muted-foreground/80">{subtitle}</p>
                    )}
                </div>
            )}

            {children && (
                <div className="mt-4 pt-4 border-t border-dashed border-border/50">
                    {children}
                </div>
            )}

            {/* Background decoration glow */}
            <div
                className={cn(
                    "absolute -right-6 -top-6 h-24 w-24 rounded-full blur-2xl opacity-20 pointer-events-none transition-opacity group-hover:opacity-30",
                    variant === 'primary' ? 'bg-orange-500' :
                        variant === 'success' ? 'bg-emerald-500' :
                            variant === 'warning' ? 'bg-amber-500' :
                                variant === 'danger' ? 'bg-red-500' : 'bg-foreground'
                )}
            />
        </div>
    );
}
