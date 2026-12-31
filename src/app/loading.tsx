export default function Loading() {
  return (
    <div className="min-h-screen bg-slate-100/80 flex flex-col">
      {/* Header Skeleton */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 h-16 px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-brand-100 animate-pulse" />
          <div className="space-y-1.5">
            <div className="w-24 h-3.5 rounded bg-slate-200 animate-pulse" />
            <div className="w-36 h-2.5 rounded bg-slate-100 animate-pulse" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-14 h-8 rounded-full bg-red-100 animate-pulse" />
          <div className="w-9 h-9 rounded-full bg-slate-100 animate-pulse" />
        </div>
      </header>

      {/* Main Content Skeleton */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        <div className="rounded-2xl bg-brand-700/90 p-5 space-y-3 animate-pulse">
          <div className="w-28 h-5 rounded-full bg-white/20" />
          <div className="w-40 h-6 rounded bg-white/25" />
          <div className="w-64 h-3 rounded bg-white/20" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
            <div className="h-9 rounded-xl bg-white/15" />
            <div className="h-9 rounded-xl bg-white/15" />
            <div className="h-9 rounded-xl bg-white/15" />
            <div className="h-9 rounded-xl bg-red-500/70" />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 space-y-2 col-span-2 sm:col-span-1 animate-pulse">
            <div className="w-20 h-3 rounded bg-slate-100" />
            <div className="w-32 h-5 rounded bg-slate-200" />
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 space-y-2 animate-pulse">
            <div className="w-20 h-3 rounded bg-slate-100" />
            <div className="w-16 h-5 rounded bg-slate-200" />
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 space-y-2 animate-pulse">
            <div className="w-20 h-3 rounded bg-slate-100" />
            <div className="w-20 h-5 rounded bg-slate-200" />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 h-32 animate-pulse" />
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 h-32 animate-pulse" />
        </div>
      </main>
    </div>
  );
}
