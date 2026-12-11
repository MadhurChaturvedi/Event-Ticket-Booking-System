export function EventSkeletonGrid() {
  return (
    <div
      className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
      aria-label="Loading events"
      role="status"
    >
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse overflow-hidden rounded-md border border-hairline-soft bg-surface-canvas"
        >
          <div className="h-32 bg-surface-strong" />
          <div className="space-y-3 p-5">
            <div className="h-4 w-24 rounded bg-surface-strong" />
            <div className="h-5 w-3/4 rounded bg-surface-strong" />
            <div className="h-4 w-1/2 rounded bg-surface-strong" />
            <div className="mt-4 flex items-center justify-between pt-2">
              <div className="h-5 w-20 rounded bg-surface-strong" />
              <div className="h-10 w-28 rounded-sm bg-surface-strong" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
