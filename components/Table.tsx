import {
  Layers,
  Plane,
  Monitor,
  BookOpen,
  ChartNoAxesCombined,
  Utensils,
  FileText,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  ListFilter,
  Ellipsis,
  ArrowDown,
  ArrowUp,
  X,
  Paperclip,
} from "lucide-react";
import { Badge, Dashboard, stamp } from "./shared";
import { statuses } from "../lib/workflow";
import { Filters, label, pageSizes, reviewQueue } from "./views";
const icons = {
  Software: Layers,
  Travel: Plane,
  Equipment: Monitor,
  Marketing: ChartNoAxesCombined,
  Events: Utensils,
  Training: BookOpen,
  General: FileText,
};
function updated(d: string) {
  const date = new Date(d);
  const today = new Date();
  const mins = Math.floor((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return mins + " min ago";
  if (date.toDateString() === today.toDateString())
    return Math.floor(mins / 60) + "h ago";
  today.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
export function Table({
  data,
  f,
  go,
  modal,
  nav,
  saved,
  act,
}: {
  data: Dashboard;
  f: Filters;
  go: (v: Partial<Filters>) => void;
  modal: (s: string) => void;
  nav: (s: string) => void;
  saved: Record<string, Filters>;
  act: (id: number, a: string) => void;
}) {
  const page = +f.page,
    size = +f.size,
    creator = data.user.role === "Creator";
  function sortable(sort: string, title: string) {
    const active = f.sort === sort;
    const Icon = active
      ? f.asc === "true"
        ? ArrowUp
        : ArrowDown
      : ArrowUpDown;
    return (
      <div
        role="columnheader"
        aria-sort={
          active ? (f.asc === "true" ? "ascending" : "descending") : "none"
        }
      >
        <button
          onClick={() =>
            go({ sort, asc: active && f.asc === "false" ? "true" : "false" })
          }
        >
          {title}
          <Icon />
        </button>
      </div>
    );
  }
  const total = Object.values(data.counts).reduce((a, b) => a + b, 0);
  const groups = creator
    ? ["All requests", ...statuses]
    : ["Submitted", "Approved", "Rejected", "Cancelled", "All requests"];
  const queue = !creator && f.status === "Submitted";
  const filters = [
    ...(f.view === "Filtered requests" ? f.status.split(",").map(label) : []),
    f.priority ? f.priority + " priority" : "",
    f.since ? "Since " + f.since : "",
  ].filter(Boolean);
  return (
    <section className="table">
      <div className="tabs" role="group" aria-label="Filter requests by status">
        {groups.map((k) => (
          <button
            key={k}
            aria-pressed={f.status === (k === "All requests" ? "" : k)}
            onClick={() =>
              nav(!creator && k === "Submitted" ? reviewQueue.view : k)
            }
          >
            {k === "Draft"
              ? "Drafts"
              : k === "Submitted"
                ? creator
                  ? "Awaiting approval"
                  : "Pending"
                : k === "All requests"
                  ? "All"
                  : k}
            <span>
              {k === "All requests"
                ? total
                : data.counts[k as keyof typeof data.counts] || 0}
            </span>
          </button>
        ))}
      </div>
      <div className="tools">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Search requests"
            placeholder="Search requests…"
            maxLength={180}
            value={f.q}
            onChange={(e) => go({ q: e.target.value })}
          />
          {!f.q && <kbd>/</kbd>}
        </label>
        {!!Object.keys(saved).length && (
          <select
            className="saved"
            aria-label="Saved views"
            value={Object.hasOwn(saved, f.view) ? f.view : ""}
            onChange={(e) => go(saved[e.target.value])}
          >
            <option disabled value="">
              Saved views
            </option>
            {Object.keys(saved).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        )}
        <button className="outline" onClick={() => modal("Filters")}>
          <ListFilter />
          Filters
        </button>
        <button
          className="outline more"
          aria-label="View options"
          title="Save view or export CSV"
          onClick={() => modal("View options")}
        >
          <Ellipsis />
        </button>
      </div>
      {!!filters.length && (
        <div className="chips">
          {filters.map((s) => (
            <span key={s}>{s}</span>
          ))}
          <button onClick={() => nav("All requests")}>
            <X />
            Clear filters
          </button>
        </div>
      )}
      {queue ? (
        <div className="queue">
          {data.items.map((i) => (
            <article className="submission" key={i.id}>
              <div>
                <sub>
                  REQ-{i.id} · {i.name} · {updated(i.submitted || i.updated)}
                </sub>
                <button className="title" onClick={() => act(i.id, "")}>
                  {i.title}
                  <ChevronRight />
                </button>
                <p>{i.description}</p>
              </div>
              <div className="responses">
                {i.voted ? (
                  <span>Waiting for another reviewer</span>
                ) : (
                  <>
                    <button
                      className="outline danger"
                      onClick={() => act(i.id, "reject")}
                    >
                      Reject
                    </button>
                    <button
                      className="primary"
                      onClick={() => act(i.id, "approve")}
                    >
                      Approve
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div role="table" aria-label="Requests">
          <div className="row head" role="row">
            {sortable("title", "Request")}
            <div role="columnheader">
              {creator ? "Request ID" : "Requester"}
            </div>
            <div role="columnheader">Status</div>
            {sortable(
              f.sort === "submitted" ? "submitted" : "updated",
              f.sort === "submitted" ? "Submitted" : "Last updated",
            )}
            <div role="columnheader">Action</div>
          </div>
          {data.items.map((i) => {
            const c = i.details.category || "General",
              Icon = icons[c];
            const d = (f.sort === "submitted" && i.submitted) || i.updated;
            return (
              <div
                role="row"
                className="row record"
                key={i.id}
                onClick={() => go({ id: String(i.id) })}
              >
                <div role="cell">
                  <button className="title">
                    <i className={c} title={c}>
                      <Icon />
                    </i>
                    <span>
                      {i.title}
                      {i.file && <Paperclip />}
                      <sub>
                        {creator ? "REQ-" + i.id : i.name} · {updated(d)}
                      </sub>
                    </span>
                  </button>
                </div>
                <div role="cell" className={creator ? "number" : ""}>
                  {creator ? "REQ-" + i.id : i.name}
                </div>
                <div role="cell">
                  <Badge status={i.status} />
                </div>
                <time dateTime={d} title={stamp(d)} role="cell">
                  {updated(d)}
                </time>
                <div role="cell">
                  <button
                    className="rowAction"
                    onClick={(e) => {
                      e.stopPropagation();
                      act(i.id, i.status === "Draft" ? "submit" : "");
                    }}
                  >
                    {i.status === "Draft"
                      ? "Submit"
                      : i.status === "Rejected"
                        ? "Feedback"
                        : "View"}
                    <ChevronRight />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {!data.items.length && (
        <div className="empty">
          <FileText />
          <h3>
            {data.total || f.q || filters.length
              ? "No matching requests"
              : queue
                ? "No pending approvals"
                : f.status
                  ? "No requests in this view"
                  : "No requests yet"}
          </h3>
          <p>
            {f.q || filters.length
              ? "Try a different search or clear the filters."
              : f.status && !queue
                ? "Choose another status to see more requests."
                : creator
                  ? "Choose New request to get started."
                  : "New submissions will appear here."}
          </p>
          {(f.q || filters.length > 0) && (
            <button onClick={() => nav("All requests")}>
              Show all requests
            </button>
          )}
        </div>
      )}
      <footer>
        <span>
          {data.total ? page * size + 1 : 0}–
          {Math.min((page + 1) * size, data.total)} of {data.total} requests
        </span>
        <select
          aria-label="Rows per page"
          value={size}
          onChange={(e) => go({ size: e.target.value })}
        >
          {pageSizes.map((n) => (
            <option key={n} value={n}>
              {n} per page
            </option>
          ))}
        </select>
        <button
          className="outline"
          aria-label="Previous"
          disabled={!page}
          onClick={() => go({ page: String(page - 1) })}
        >
          <ChevronLeft />
        </button>
        <button
          className="outline"
          aria-label="Next"
          disabled={(page + 1) * size >= data.total}
          onClick={() => go({ page: String(page + 1) })}
        >
          <ChevronRight />
        </button>
      </footer>
    </section>
  );
}
