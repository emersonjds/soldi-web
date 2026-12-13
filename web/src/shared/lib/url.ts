/** In the static export, `router.replace` to the same pathname with only a new query is dropped (SOL-120); the History API syncs into `useSearchParams`. */
export const replaceUrl = (url: string) => window.history.replaceState(null, "", url);
