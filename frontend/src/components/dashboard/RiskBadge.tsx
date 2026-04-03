import { cn } from '@/lib/utils';

interface RiskBadgeProps {
    level: 'high' | 'medium' | 'low';
    showLabel?: boolean;
    pulse?: boolean;
    className?: string;
}

const levelConfig = {
    high: {
        label: '高风险',
        className: 'risk-badge-high',
        dotColor: 'bg-red-500',
    },
    medium: {
        label: '中风险',
        className: 'risk-badge-medium',
        dotColor: 'bg-amber-500',
    },
    low: {
        label: '低风险',
        className: 'risk-badge-low',
        dotColor: 'bg-green-500',
    },
};

export function RiskBadge({ level, showLabel = true, pulse = false, className }: RiskBadgeProps) {
    const config = levelConfig[level];

    return (
        <span className={cn('risk-badge', config.className, className)}>
            <span
                className={cn(
                    'w-2 h-2 rounded-full mr-1.5',
                    config.dotColor,
                    pulse && level === 'high' && 'pulse-alert'
                )}
            />
            {showLabel && config.label}
        </span>
    );
}

interface RiskLevelBarProps {
    high: number;
    medium: number;
    low: number;
    showLabels?: boolean;
    className?: string;
}

export function RiskLevelBar({ high, medium, low, showLabels = true, className }: RiskLevelBarProps) {
    const total = high + medium + low;

    if (total === 0) return null;

    const highPercent = (high / total) * 100;
    const mediumPercent = (medium / total) * 100;
    const lowPercent = (low / total) * 100;

    return (
        <div className={cn('space-y-2', className)}>
            <div className="flex h-3 rounded-full overflow-hidden bg-muted">
                {high > 0 && (
                    <div
                        className="bg-red-500 transition-all duration-500"
                        style={{ width: `${highPercent}%` }}
                    />
                )}
                {medium > 0 && (
                    <div
                        className="bg-amber-500 transition-all duration-500"
                        style={{ width: `${mediumPercent}%` }}
                    />
                )}
                {low > 0 && (
                    <div
                        className="bg-green-500 transition-all duration-500"
                        style={{ width: `${lowPercent}%` }}
                    />
                )}
            </div>

            {showLabels && (
                <div className="flex justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-red-500" />
                        高风险 {high}
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                        中风险 {medium}
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-green-500" />
                        低风险 {low}
                    </span>
                </div>
            )}
        </div>
    );
}
