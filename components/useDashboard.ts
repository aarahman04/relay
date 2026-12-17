import { useEffect, useRef, useState } from "react";
import { call, Dashboard, Failure, onRemoteChange } from "./shared";
import { Filters } from "./views";

/**
 * Loads the dashboard for the current filters, then refreshes every 15
 * seconds and on window focus while the tab is visible. `redirect` may
 * return true to discard a result after changing the filters.
 */
export function useDashboard(
  filters: Filters,
  enabled: boolean,
  redirect: (data: Dashboard) => boolean,
) {
  const [data, setData] = useState<Dashboard>(),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0),
    // Bumped to ignore responses that arrive after the view changed.
    sequence = useRef(0);
  useEffect(() => {
    if (!enabled) return;
    const index = ++sequence.current;
    const load = async () => {
      if (document.hidden) return;
      try {
        const params = new URLSearchParams(filters);
        params.delete("id");
        const next: Dashboard = await call("requests?" + params);
        if (index !== sequence.current || redirect(next)) return;
        setData(next);
        setError("");
      } catch (e) {
        if (
          index === sequence.current &&
          !(e instanceof Failure && e.status === 401)
        )
          setError((e as Error).message);
      }
    };
    const initial = setTimeout(load, 180),
      interval = setInterval(load, 15000);
    window.addEventListener("focus", load);
    const stopRemote = onRemoteChange(load);
    return () => {
      stopRemote();
      sequence.current++;
      clearTimeout(initial);
      clearInterval(interval);
      window.removeEventListener("focus", load);
    };
  }, [filters, enabled, revision]);
  return {
    data,
    error,
    setError,
    reload: () => setRevision((x) => x + 1),
    /** Forget the current user's data, e.g. after sign-out or a role switch. */
    reset: () => {
      sequence.current++;
      setData(undefined);
    },
  };
}
