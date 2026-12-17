import React from 'react';

export function SkeletonLoader() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading academic data">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-44 animate-pulse rounded-2xl border border-[#E5E7EB] bg-zinc-100 p-5 dark:border-white/[0.06] dark:bg-[#121215]"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-2xl border border-[#E5E7EB] bg-zinc-100 lg:col-span-8 dark:border-white/[0.06] dark:bg-[#121215]" />
        <div className="space-y-5 lg:col-span-4">
          <div className="h-32 animate-pulse rounded-2xl border border-[#E5E7EB] bg-zinc-100 dark:border-white/[0.06] dark:bg-[#121215]" />
          <div className="h-32 animate-pulse rounded-2xl border border-[#E5E7EB] bg-zinc-100 dark:border-white/[0.06] dark:bg-[#121215]" />
        </div>
      </div>
    </div>
  );
}
