'use client';

import React from 'react';
import { Badge } from '@/components/ui/badge';

type HeaderColor = 'primary' | 'pink' | 'violet' | 'emerald' | 'amber' | 'blue';

interface PageHeaderProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  badge?: string;
  actions?: React.ReactNode;
  color?: HeaderColor;
}

const colorMap: Record<HeaderColor, { halo: string; gradient: string }> = {
  primary: { halo: 'bg-primary/20', gradient: 'from-primary to-primary/60' },
  pink:    { halo: 'bg-pink-500/20', gradient: 'from-pink-500 to-rose-500' },
  violet:  { halo: 'bg-violet-500/20', gradient: 'from-violet-500 to-purple-500' },
  emerald: { halo: 'bg-emerald-500/20', gradient: 'from-emerald-500 to-teal-500' },
  amber:   { halo: 'bg-amber-500/20', gradient: 'from-amber-500 to-orange-500' },
  blue:    { halo: 'bg-blue-500/20', gradient: 'from-blue-500 to-cyan-500' },
};

export function PageHeader({
  icon,
  title,
  description,
  badge,
  actions,
  color = 'primary',
}: PageHeaderProps) {
  const { halo, gradient } = colorMap[color];

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <div className={`absolute inset-0 ${halo} blur-xl rounded-full`} />
        <div className={`relative bg-gradient-to-br ${gradient} p-3 rounded-xl`}>
          {icon}
        </div>
      </div>
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {description && (
          <p className="text-muted-foreground">{description}</p>
        )}
      </div>
      {(badge || actions) && (
        <div className="ml-auto flex items-center gap-2">
          {badge && <Badge variant="secondary">{badge}</Badge>}
          {actions}
        </div>
      )}
    </div>
  );
}
