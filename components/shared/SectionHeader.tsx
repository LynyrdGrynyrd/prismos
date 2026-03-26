interface SectionHeaderProps {
  title: string;
  badge?: string;
}

export function SectionHeader({ title, badge }: SectionHeaderProps) {
  return (
    <div className="flex items-center gap-3 mb-3">
      <h2 className="text-sm font-semibold uppercase tracking-widest text-[#1e3a5f] dark:text-slate-300 whitespace-nowrap">
        {title}
      </h2>
      <div className="flex-1 h-px bg-border" />
      {badge && (
        <span className="text-xs font-medium text-muted-foreground tabular-nums whitespace-nowrap">
          {badge}
        </span>
      )}
    </div>
  );
}
