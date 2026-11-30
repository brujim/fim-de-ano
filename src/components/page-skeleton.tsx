export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      <div className="h-9 w-1/3 animate-pulse rounded-lg bg-surface-2" />
      <div className="h-40 animate-pulse rounded-2xl bg-surface-2" />
      <div className="h-40 animate-pulse rounded-2xl bg-surface-2" />
    </div>
  );
}
