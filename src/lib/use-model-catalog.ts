"use client";

import { useEffect, useState } from "react";
import type { CatalogModel } from "@/lib/ai/model-catalog";

export interface CatalogProvider {
  id: string;
  label: string;
  models: CatalogModel[];
}

/** Fetches the Provider → Model catalog once per mount from /api/models
 * (see that route for why this isn't fetched inline in each component). */
export function useModelCatalog(): { providers: CatalogProvider[]; loading: boolean } {
  const [providers, setProviders] = useState<CatalogProvider[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/models")
      .then((res) => res.json())
      .then((data: { providers?: CatalogProvider[] }) => {
        if (!cancelled) setProviders(data.providers ?? []);
      })
      .catch(() => {
        if (!cancelled) setProviders([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { providers, loading };
}
