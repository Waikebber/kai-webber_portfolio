"use client";

import { useEffect, useMemo, useState } from "react";
import type { TickerRow } from "@/types/markets";
import { createClient } from "@/lib/supabase/client";

const ORDERED_SECTORS = [
  "All",
  "Technology",
  "Healthcare",
  "Industrials",
  "Financials",
  "Energy",
  "Consumer Disc.",
  "Materials",
  "Real Estate",
  "Utilities",
  "Comm. Services",
];

export function useMarketsTickers() {
  const [tickers, setTickers] = useState<TickerRow[]>([]);
  const [watchlistSet, setWatchlistSet] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [sector, setSector] = useState("All");
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  function loadTickers(signal?: AbortSignal) {
    return fetch("/api/markets/tickers", { signal })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then(setTickers)
      .catch((error) => {
        if (!signal?.aborted) console.error("Ticker request failed", error);
      })
      .finally(() => { if (!signal?.aborted) setLoading(false); });
  }

  function reload() {
    setLoading(true);
    return loadTickers();
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    loadTickers(signal);
    createClient().from("user_watchlist").select("ticker").abortSignal(signal)
      .then(({ data }) => {
        if (!signal.aborted) setWatchlistSet(new Set(data?.map((r) => r.ticker) ?? []));
      });
    return () => controller.abort();
  }, []);

  const sectors = useMemo(() => {
    const present = new Set(tickers.map((t) => t.sector).filter(Boolean) as string[]);
    return ORDERED_SECTORS.filter((s) => s === "All" || present.has(s));
  }, [tickers]);

  // Overlay per-user watchlist onto backend ticker data
  const tickersWithWatchlist = useMemo(
    () => tickers.map((t) => ({ ...t, in_watchlist: watchlistSet.has(t.ticker) })),
    [tickers, watchlistSet]
  );

  const filtered = useMemo(() => {
    return tickersWithWatchlist.filter((t) => {
      if (sector !== "All" && t.sector !== sector) return false;
      if (search) {
        const q = search.toLowerCase();
        return t.ticker.toLowerCase().includes(q) || t.company_name.toLowerCase().includes(q);
      }
      return true;
    });
  }, [tickersWithWatchlist, sector, search]);

  async function deactivate(ticker: string) {
    setDeleting(ticker);
    try {
      await fetch(`/api/markets/tickers/${ticker}`, { method: "DELETE" });
      await reload();
    } finally {
      setDeleting(null);
    }
  }

  async function toggleWatchlist(ticker: string, currentlyIn: boolean) {
    setWatchlistSet((prev) => {
      const next = new Set(prev);
      if (currentlyIn) next.delete(ticker);
      else next.add(ticker);
      return next;
    });
    const res = await fetch(`/api/markets/tickers/${ticker}/watchlist`, {
      method: currentlyIn ? "DELETE" : "POST",
    });
    if (!res.ok) {
      setWatchlistSet((prev) => {
        const next = new Set(prev);
        if (currentlyIn) next.add(ticker);
        else next.delete(ticker);
        return next;
      });
      console.error("Watchlist toggle failed", res.status, await res.text());
    }
  }

  return {
    tickers: tickersWithWatchlist,
    filtered,
    loading,
    sectors,
    sector,
    setSector,
    search,
    setSearch,
    deleting,
    deactivate,
    toggleWatchlist,
    reload,
  };
}
