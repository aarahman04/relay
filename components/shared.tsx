import { ReactNode, useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Activity, Item, Status, User } from "../lib/workflow";
import { label } from "./views";
export type Dashboard = {
  user: User;
  items: Item[];
  counts: Partial<Record<Status, number>>;
  total: number;
  alerts: Activity[];
  metrics: { hours: string | null; oldest: string | null; urgent: number };
  ai: boolean;
};
export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
/**
 * Demo account this page acts as inside the side-by-side demo, from the
 * iframe's name ("relay:jamie"); empty everywhere else. See lib/http.ts.
 */
export const actingAs =
  typeof window !== "undefined" && window.name.startsWith("relay:")
    ? window.name.slice(6)
    : "";
// Tells the other demo pane to refresh after this one changes something.
const changes =
  typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("relay") : null;
export const onRemoteChange = (fn: () => void) => {
  changes?.addEventListener("message", fn);
  return () => changes?.removeEventListener("message", fn);
};
export async function call(
  path: string,
  method = "GET",
  input?: unknown,
  key?: string,
) {
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
      ...(actingAs ? { "X-Relay-As": actingAs } : {}),
    },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  const result = await res.json();
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event("expired"));
    throw new Failure(res.status, result.error);
  }
  if (method !== "GET" && path !== "session") changes?.postMessage(path);
  return result;
}
export const stamp = (d: string) =>
  new Date(d).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export function Badge({ status }: { status: Status }) {
  return <span className={"badge " + status}>{label(status)}</span>;
}
export function Modal({
  name,
  close,
  children,
  wide = false,
}: {
  name: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!,
      prev = document.activeElement as HTMLElement;
    d.showModal();
    return () => {
      d.close();
      prev?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "drawer" : ""}
      aria-label={name}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="bar">
        <h3>{name}</h3>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
