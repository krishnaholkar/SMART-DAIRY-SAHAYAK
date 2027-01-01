"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Loader2 } from "lucide-react";

export function LogoutButton({
  label,
  endpoint = "/api/auth/logout",
  redirectTo = "/farmer/login"
}: {
  label: string;
  endpoint?: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch(endpoint, { method: "POST" });
      router.push(redirectTo);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className="btn btn-secondary min-h-[42px] px-4 text-sm"
    >
      {loading ? <Loader2 className="animate-spin" size={16} /> : <LogOut size={16} />}
      <span>{label}</span>
    </button>
  );
}
