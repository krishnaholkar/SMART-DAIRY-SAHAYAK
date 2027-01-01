import Link from "next/link";

export default function NotFound() {
  return (
    <main className="container grid min-h-screen place-items-center py-12">
      <div className="card w-full max-w-md text-center space-y-4">
        <p className="text-4xl font-black text-[#176b43]">404</p>
        <h1 className="text-xl font-black">यह पेज नहीं मिला</h1>
        <p className="muted text-sm">
          आप जो पेज खोज रहे हैं वह उपलब्ध नहीं है या हटा दिया गया है। (Page not found)
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link href="/" className="btn btn-primary">
            होम पेज पर जाएं
          </Link>
          <Link href="/farmer/dashboard" className="btn btn-secondary">
            डैशबोर्ड
          </Link>
        </div>
      </div>
    </main>
  );
}
