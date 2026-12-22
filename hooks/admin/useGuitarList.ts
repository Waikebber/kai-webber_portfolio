"use client";

import { useEffect, useReducer, useState } from "react";

export function useGuitarList<T>(parentId: string, load: (id: string) => Promise<T[]>) {
  const [revision, refresh] = useReducer((n: number) => n + 1, 0);
  const [result, setResult] = useState<{
    parentId: string;
    revision: number;
    items: T[];
  } | null>(null);

  useEffect(() => {
    let current = true;
    load(parentId).then((items) => {
      if (current) setResult({ parentId, revision, items });
    });
    return () => { current = false; };
  }, [parentId, revision, load]);

  const list = result?.parentId === parentId ? result : null;
  return { items: list?.items ?? [], loading: list?.revision !== revision, refresh };
}
