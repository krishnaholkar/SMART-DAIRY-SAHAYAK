"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function FarmerDashboardError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[farmer/dashboard] Render error:", error);
  }, [error]);

  return (
    <main className="container grid min-h-[60vh] place-items-center py-10">
      <section className="card w-full max-w-md space-y-4 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-red-700">
          <AlertCircle size={26} aria-hidden="true" />
        </div>
        <h1 className="text-xl font-black">डैशबोर्ड लोड करने में समस्या आई</h1>
        <p className="muted text-sm">
          कृपया अपना इंटरनेट कनेक्शन जांचें और दोबारा प्रयास करें। आपका डेटा सुरक्षित है।
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button type="button" onClick={reset} className="btn btn-primary gap-2">
            <RefreshCw size={16} aria-hidden="true" />
            <span>दोबारा प्रयास करें</span>
          </button>
          <Link href="/" className="btn btn-secondary">
            होम पेज
          </Link>
        </div>
      </section>
    </main>
  );
}
