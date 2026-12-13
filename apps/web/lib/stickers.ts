"use client";

import type { ListStickersResponse, Sticker } from "@messages/shared-types";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "./api";

/** The stickers of a conversation. Loaded the first time `wanted` is true. */
export function useStickers(conversationId: string, getToken: () => Promise<string | null>, wanted: boolean) {
  const [data, setData] = useState<ListStickersResponse | null>(null);
  const [error, setError] = useState<unknown>(null);
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await apiFetch(`/stickers?conversationId=${conversationId}`, await tokenRef.current()));
    } catch (err) {
      setError(err);
    }
  }, [conversationId]);

  useEffect(() => {
    if (wanted && !data) void load();
    // `data` is left out: a failed load waits for the person to retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, load]);

  const setFavorite = useCallback(async (sticker: Sticker, favorite: boolean) => {
    const update = (on: boolean) =>
      setData(
        (current) =>
          current && {
            ...current,
            favorites: [...(on ? [sticker] : []), ...current.favorites.filter((s) => s.id !== sticker.id)],
          },
      );
    update(favorite);
    try {
      await apiFetch(`/stickers/favorites/${encodeURIComponent(sticker.id)}`, await tokenRef.current(), {
        method: favorite ? "PUT" : "DELETE",
      });
    } catch (err) {
      update(!favorite);
      throw err;
    }
  }, []);

  return { data, error, load, setFavorite };
}
