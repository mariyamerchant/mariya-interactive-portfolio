"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { portfolioUpdateChannel } from "@/lib/portfolio-update";

export function usePortfolioRefresh() {
  const router = useRouter();
  useEffect(() => {
    const channel = typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(portfolioUpdateChannel);
    const refresh = () => { if (!document.hidden) router.refresh(); };
    if (channel) channel.onmessage = event => { if (event.data === "changed") refresh(); };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      channel?.close();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
}

export function PortfolioRefresh() {
  usePortfolioRefresh();
  return null;
}
