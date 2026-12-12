import React from 'react';

export function SkeletonLoader() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading academic data">
      <div className="h-12 animate-pulse rounded-lg border border-[#E5E7EB] bg-zinc-100 dark:border-[#22262E] dark:bg-[#111114]" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-lg border border-[#E5E7EB] bg-zinc-100 p-4 dark:border-[#22262E] dark:bg-[#111114]"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="h-64 animate-pulse rounded-lg border border-[#E5E7EB] bg-zinc-100 lg:col-span-2 dark:border-[#22262E] dark:bg-[#111114]" />
        <div className="h-64 animate-pulse rounded-lg border border-[#E5E7EB] bg-zinc-100 dark:border-[#22262E] dark:bg-[#111114]" />
      </div>
    </div>
  );
}
