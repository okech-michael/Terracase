"use client";

import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";

export function useApiResource<T>(path: string | null) {
  const { authorizedRequest, user, loading: authLoading } = useAuth();
  const [resource, setResource] = useState<{
    key: string | null;
    data: T | null;
    error: string | null;
  }>({ key: null, data: null, error: null });
  const [revision, setRevision] = useState(0);

  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const key =
    !authLoading && user && path
      ? JSON.stringify([user.id, path, revision])
      : null;
  const hasCurrentResource = key !== null && resource.key === key;

  useEffect(() => {
    if (!key || !path) return;

    let active = true;
    authorizedRequest<T>(path)
      .then((data) => {
        if (active) setResource({ key, data, error: null });
      })
      .catch((caught: unknown) => {
        if (active) {
          setResource({
            key,
            data: null,
            error: caught instanceof Error
              ? caught.message
              : "The request could not be completed.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [authorizedRequest, key, path]);

  const setData = useCallback<Dispatch<SetStateAction<T | null>>>(
    (nextData) => {
      if (!key) return;
      setResource((current) => ({
        key,
        data: typeof nextData === "function"
          ? (nextData as (previous: T | null) => T | null)(
              current.key === key ? current.data : null,
            )
          : nextData,
        error: current.key === key ? current.error : null,
      }));
    },
    [key],
  );

  return {
    data: hasCurrentResource ? resource.data : null,
    loading: Boolean(path) && (authLoading || Boolean(user && !hasCurrentResource)),
    error: hasCurrentResource ? resource.error : null,
    reload,
    setData,
  };
}
