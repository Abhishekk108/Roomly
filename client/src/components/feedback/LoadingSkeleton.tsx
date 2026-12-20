export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading dashboard" role="status">
      <div className="h-10 w-64 animate-pulse rounded bg-surface-raised" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-36 animate-pulse rounded-lg bg-surface-raised" />
        <div className="h-36 animate-pulse rounded-lg bg-surface-raised" />
      </div>
      <div className="h-24 animate-pulse rounded-lg bg-surface-raised" />
      <div className="space-y-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-20 animate-pulse rounded-lg bg-surface-raised"
          />
        ))}
      </div>
    </div>
  )
}

export function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading meeting details" role="status">
      <div className="h-9 w-72 animate-pulse rounded bg-surface-raised" />
      <div className="h-12 animate-pulse rounded bg-surface-raised" />
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="h-24 animate-pulse rounded-lg bg-surface-raised"
        />
      ))}
    </div>
  )
}
