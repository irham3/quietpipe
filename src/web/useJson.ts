import { useEffect, useState } from 'react';

/** Loads a JSON file shipped with the site. */
export function useJson<T>(load: () => Promise<T>): T | undefined {
  const [data, setData] = useState<T>();
  useEffect(() => {
    let live = true;
    load().then(
      (value) => {
        if (live) setData(value);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [load]);
  return data;
}

export async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return (await response.json()) as T;
}
