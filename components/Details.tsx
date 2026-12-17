import { useEffect, useState } from "react";
import { Activity, Item } from "../lib/workflow";
import {
  Badge,
  Modal,
  call,
  Dashboard,
  stamp,
  Failure,
  onRemoteChange,
  actingAs,
} from "./shared";
import { Copy, Paperclip } from "lucide-react";
export function Details({
  id,
  data,
  close,
  edit,
  done,
  notify,
  initial,
  demo,
  switchRole,
}: {
  id: number;
  data: Dashboard;
  close: () => void;
  edit: (item: Item, copy: boolean) => void;
  done: (msg: string, next: boolean) => void;
  notify: (msg: string) => void;
  initial: string;
  demo: boolean;
  switchRole: () => void;
}) {
  const [item, set] = useState<Item>(),
    [activity, A] = useState<Activity[]>([]),
    [comment, C] = useState(""),
    [busy, B] = useState(false),
    [action, pick] = useState(""),
    [error, E] = useState("");
  useEffect(() => {
    if (action === "reject" && item)
      document.querySelector<HTMLTextAreaElement>("dialog textarea")?.focus();
  }, [action, item]);
  const creator = data.user.role === "Creator",
    draft = item?.status === "Draft",
    pending = item?.status === "Submitted";
  const actions = creator
    ? draft
      ? ["submit", "cancel"]
      : pending
        ? ["cancel"]
        : []
    : pending && !item?.voted
      ? ["approve", "reject"]
      : [];
  async function load() {
    const res = await call("requests?id=" + id);
    set(res.item);
    A(res.activity);
  }
  async function run(fn: () => Promise<void>) {
    B(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E((e as Error).message);
      if (e instanceof Failure && e.status === 409) {
        pick("");
        await load().catch(() => {});
      }
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    run(async () => {
      await load();
      pick(initial);
    });
  }, [id]);
  useEffect(() => {
    if (action || busy || !item) return;
    const refresh = () => load().catch(() => {});
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 15000);
    const stopRemote = onRemoteChange(refresh);
    return () => {
      clearInterval(timer);
      stopRemote();
    };
  }, [id, item, action, busy]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLInputElement ||
        action ||
        busy ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      const a = actions.find((a) => a[0] === e.key);
      if (a) pick(a);
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  function save(a: string, next = false) {
    run(async () => {
      const changed = await call("requests", "PATCH", {
        id,
        version: item!.version,
        action: a,
        comment,
      });
      if (a === "comment") {
        C("");
        notify("Comment added");
        await load();
        return;
      }
      done(
        "REQ-" +
          id +
          " · " +
          (a === "approve" && changed.status === "Submitted"
            ? "First approval recorded"
            : changed.status),
        next,
      );
    });
  }
  return (
    <Modal
      wide
      name={"REQ-" + id}
      close={() => {
        if (!busy && (!comment || confirm("Discard comment?"))) close();
      }}
    >
      {item ? (
        <>
          <div className="bar">
            <Badge status={item.status} />
            <button
              onClick={() =>
                run(async () => {
                  await navigator.clipboard.writeText(location.href);
                  notify("Request link copied");
                })
              }
            >
              <Copy />
              Copy link
            </button>
          </div>
          <h2>{item.title}</h2>
          <p>
            {item.name} · {stamp(item.created)}
          </p>
          <div className="journey">
            <div className="stages" aria-label="Workflow progress">
              {(item.status === "Cancelled" && !item.submitted
                ? ["Draft", "Cancelled"]
                : [
                    "Draft",
                    "Submitted",
                    draft || pending ? "Decision" : item.status,
                  ]
              ).map((label, i) => (
                <span
                  key={label}
                  className={
                    i <= (draft ? 0 : pending ? 1 : 2) ? "reached" : ""
                  }
                >
                  {label}
                </span>
              ))}
            </div>
            <p>
              {draft
                ? "Only you can see this draft. Submit it when you’re ready for a reviewer to decide."
                : pending
                  ? creator
                    ? "Sent for approval. You can cancel until a reviewer makes a decision."
                    : item.voted
                      ? "Waiting for the second reviewer."
                      : "Check the details below, then approve or reject this request."
                  : item.status === "Rejected"
                    ? "Rejected. Read the feedback in Activity."
                    : item.status === "Approved"
                      ? "Approved. No further action is needed."
                      : "Cancelled by the creator. No review is needed."}
            </p>
            {demo && pending && creator && (
              <button className="outline" onClick={switchRole}>
                Switch role to review
              </button>
            )}
          </div>
          <h4>Description</h4>
          <p className="description">{item.description}</p>
          <dl>
            {Object.entries({
              category: "General",
              priority: "Normal",
              ...item.details,
            }).map(
              ([k, v]) =>
                v && (
                  <div key={k}>
                    <dt>{k === "due" ? "Needed by" : k}</dt>
                    <dd>{v}</dd>
                  </div>
                ),
            )}
          </dl>
          {item.file && (
            <p>
              <a
                href={"/api/files?id=" + id}
                onClick={
                  // A plain link can't carry a demo pane's account header.
                  actingAs
                    ? (e) => {
                        e.preventDefault();
                        run(async () => {
                          const res = await fetch("/api/files?id=" + id, {
                            headers: { "X-Relay-As": actingAs },
                          });
                          if (!res.ok) throw new Error((await res.json()).error);
                          const link = document.createElement("a");
                          link.href = URL.createObjectURL(await res.blob());
                          link.download = item.file!;
                          link.click();
                          URL.revokeObjectURL(link.href);
                        });
                      }
                    : undefined
                }
              >
                <Paperclip /> {item.file}
              </a>
            </p>
          )}
          {draft && creator && (
            <label className="attach">
              {item.file ? "Replace" : "Add"} attachment · PDF, TXT, PNG or
              JPEG, up to 1 MB
              <input
                type="file"
                accept=".pdf,.png,.txt,.jpg,.jpeg"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file)
                    run(async () => {
                      if (file.size > 1048576)
                        throw Error("Choose a file under 1 MB.");
                      const reader = new FileReader();
                      const content = await new Promise<string>(
                        (resolve, reject) => {
                          reader.onload = () =>
                            resolve(String(reader.result).split(",")[1]);
                          reader.onerror = reject;
                          reader.readAsDataURL(file);
                        },
                      );
                      await call("files", "POST", {
                        id,
                        name: file.name,
                        content,
                      });
                      await load();
                    });
                }}
              />
            </label>
          )}
          {creator && (
            <button className="outline" onClick={() => edit(item, !draft)}>
              {draft ? "Edit draft" : "Duplicate as draft"}
            </button>
          )}
          {pending && item.stages > 1 && (
            <p>
              {item.votes} of {item.stages} approvals ·{" "}
              {item.voted
                ? "Waiting for another reviewer"
                : item.stages + " reviewers required"}
            </p>
          )}
          <h4>Activity</h4>
          <ol>
            {activity.map((x) => (
              <li key={x.id}>
                {x.action} · {x.name}
                <time>{stamp(x.at)}</time>
                {x.body && <p>{x.body}</p>}
              </li>
            ))}
            {!activity.some((a) => a.action === "Created") && (
              <li>
                Imported request · {item.name}
                <time>{stamp(item.created)}</time>
              </li>
            )}
          </ol>
          {!draft && (
            <label className="feedback">
              {action === "reject"
                ? "Reason for rejection (required)"
                : "Comment"}
              <textarea
                maxLength={2000}
                value={comment}
                placeholder="Share context with the team"
                onChange={(e) => C(e.target.value)}
              />
              {!action && (
                <button
                  className="outline"
                  disabled={busy || !comment.trim()}
                  onClick={() => save("comment")}
                >
                  Post comment
                </button>
              )}
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          {!!actions.length && (
            <div className="dock decisions">
              {action && (
                <p className="decision" role="status">
                  {action === "submit"
                    ? "Once submitted, this request is read-only. You can still cancel before a decision."
                    : action === "reject"
                      ? "Add a reason above. Rejection is final."
                      : action === "cancel"
                        ? "Cancel this request? This cannot be undone."
                        : item && item.stages > item.votes + 1
                          ? "Approve this request? Another reviewer must also approve it."
                          : "Approve this request? This decision is final."}
                </p>
              )}
              {action ? (
                <>
                  <button disabled={busy} onClick={() => pick("")}>
                    Back
                  </button>
                  <button
                    className={
                      action === "reject" || action === "cancel"
                        ? "primary destructive"
                        : "primary"
                    }
                    disabled={busy || (action === "reject" && !comment.trim())}
                    onClick={() => save(action)}
                  >
                    Confirm {action}
                  </button>
                  {!creator && (
                    <button
                      className="outline"
                      disabled={
                        busy || (action === "reject" && !comment.trim())
                      }
                      onClick={() => save(action, true)}
                    >
                      Confirm & next
                    </button>
                  )}
                </>
              ) : (
                actions.map((a, i) => (
                  <button
                    key={a}
                    className={
                      i || a === "cancel" ? "outline danger" : "primary"
                    }
                    disabled={busy}
                    onClick={() => pick(a)}
                  >
                    {a[0].toUpperCase() + a.slice(1)} request
                  </button>
                ))
              )}
            </div>
          )}
        </>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        <p>Loading request…</p>
      )}
    </Modal>
  );
}
