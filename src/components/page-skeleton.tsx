const TONE_BG = {
  light: 'bg-neutral-200',
  dark: 'bg-neutral-800',
};

function SkeletonBar({ className = '', tone = 'light' }: { className?: string; tone?: 'light' | 'dark' }) {
  return <div className={`animate-pulse rounded-lg ${TONE_BG[tone]} ${className}`} />;
}

/** Skeleton genérico para páginas con una lista (menú, mesas, pedidos, tenants). */
export function PageSkeleton({ rows = 4, tone = 'light' }: { rows?: number; tone?: 'light' | 'dark' }) {
  return (
    <div className="flex flex-col gap-3 p-4" aria-hidden>
      <SkeletonBar tone={tone} className="h-6 w-40" />
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonBar key={i} tone={tone} className="h-16 w-full" />
      ))}
    </div>
  );
}

/** Skeleton para dashboards con tiles de métricas + una lista debajo. */
export function DashboardSkeleton({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  return (
    <div className="flex flex-col gap-4 p-4" aria-hidden>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonBar key={i} tone={tone} className="h-20 w-full" />
        ))}
      </div>
      <SkeletonBar tone={tone} className="h-64 w-full" />
    </div>
  );
}
