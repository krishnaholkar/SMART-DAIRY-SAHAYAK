export default function FarmerDashboardLoading() {
  return (
    <main className="container py-6 sm:py-8 space-y-6" aria-busy="true" aria-label="लोड हो रहा है">
      <div className="card h-24 animate-pulse bg-[#eff5f0]" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="card h-28 animate-pulse bg-[#eff5f0]" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card h-20 animate-pulse bg-[#eff5f0]" />
        ))}
      </div>
      <div className="card h-48 animate-pulse bg-[#eff5f0]" />
    </main>
  );
}
