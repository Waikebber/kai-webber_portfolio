"use client";

import { useGuitarList } from "./useGuitarList";
import { createClient } from "@/lib/supabase/client";
import type { Tab } from "@/types/guitar-tabs";

export function useTabs(songId: string) {
  const { items, loading, refresh } = useGuitarList(songId, fetchTabs);
  return { tabs: items, loading, refresh };
}

async function fetchTabs(songId: string): Promise<Tab[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("tabs")
    .select("*, tunings(*)")
    .eq("song_id", songId)
    .order("created_at");

  return (data ?? []).map((t) => ({
    ...t,
    tuning: t.tunings ?? null,
  }));
}
