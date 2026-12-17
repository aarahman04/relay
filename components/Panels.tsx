// Contents of the small dialogs opened from the header and toolbar.
import { ChartNoAxesCombined, Download } from "lucide-react";
import { Status, statuses, User } from "../lib/workflow";
import { call, Dashboard, stamp } from "./shared";
import { builtInViews, Filters, label, sortOptions } from "./views";

export function AccountPanel({
  user,
  demo,
  signedOut,
  failed,
}: {
  user: User;
  demo: boolean;
  signedOut: () => void;
  failed: (message: string) => void;
}) {
  return (
    <>
      <p>
        {user.name} · {user.role}
      </p>
      <button
        className="primary"
        onClick={async () => {
          try {
            await call("session", "DELETE");
            // Drop this tab's unsaved editor drafts.
            Object.keys(sessionStorage)
              .filter((k) => k.startsWith("relay:"))
              .forEach((k) => sessionStorage.removeItem(k));
            signedOut();
          } catch (e) {
            failed((e as Error).message);
          }
        }}
      >
        {demo ? "Switch account" : "Sign out"}
      </button>
    </>
  );
}

export function NotificationsPanel({
  data,
  show,
}: {
  data: Dashboard;
  show: (id: number) => void;
}) {
  if (!data.alerts.length)
    return (
      <div className="empty">
        <h3>No updates yet</h3>
        <p>
          {data.user.role === "Creator"
            ? "Decisions and comments from reviewers will appear here. Saving a draft is private."
            : "New submissions and comments from other people will appear here."}
        </p>
      </div>
    );
  return (
    <>
      {data.alerts.map((a) => (
        <button className="notice" key={a.id} onClick={() => show(a.request)}>
          {a.title}
          <sub>
            {a.name} · {a.action} · {stamp(a.at)}
          </sub>
        </button>
      ))}
    </>
  );
}

export function CommandsPanel({
  creator,
  home,
  create,
  nav,
}: {
  creator: boolean;
  home: string;
  create: () => void;
  nav: (view: string) => void;
}) {
  // Reviewers never see drafts, and their home view already lists submissions.
  const views = [home, "All requests", ...statuses].filter(
    (v) => creator || (v !== "Draft" && v !== "Submitted"),
  );
  return (
    <>
      {creator && <button onClick={create}>New request · N</button>}
      {views.map((v) => (
        <button key={v} onClick={() => nav(v)}>
          {label(v)}
        </button>
      ))}
    </>
  );
}

export function InsightsPanel({
  data,
  nav,
}: {
  data: Dashboard;
  nav: (view: string) => void;
}) {
  const n = (s: Status) => data.counts[s] || 0,
    total = Object.values(data.counts).reduce((a, b) => a + b, 0),
    decided = n("Approved") + n("Rejected");
  return (
    <>
      <p>
        {data.metrics.hours
          ? "Average decision time is " + data.metrics.hours + " hours."
          : "Decision time will appear after the first review with submission and decision timestamps."}
      </p>
      {visibleStatuses(data.user).map((s) => (
        <button className="insight" key={s} onClick={() => nav(s)}>
          {label(s)}
          <progress max={total || 1} value={n(s)} />
          {n(s)}
        </button>
      ))}
      <p>
        {decided
          ? Math.round((n("Approved") * 100) / decided) +
            "% of decisions approved."
          : "No decisions yet."}
      </p>
    </>
  );
}

export function FiltersPanel({
  user,
  filters,
  go,
  nav,
}: {
  user: User;
  filters: Filters;
  go: (changes: Partial<Filters>) => void;
  nav: (view: string) => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        go({
          view: "Filtered requests",
          status: form.getAll("status").join(","),
          since: String(form.get("since")),
          priority: String(form.get("priority")),
          sort: String(form.get("sort")),
          asc: String(form.get("asc")),
        });
      }}
    >
      {visibleStatuses(user).map((s) => (
        <label className="check" key={s}>
          <input
            type="checkbox"
            name="status"
            value={s}
            defaultChecked={filters.status.split(",").includes(s)}
          />
          {label(s)}
        </label>
      ))}
      <label>
        Updated since
        <input type="date" name="since" defaultValue={filters.since} />
      </label>
      <label>
        Priority
        <select name="priority" defaultValue={filters.priority}>
          <option value="">Any</option>
          <option>High</option>
          <option>Normal</option>
          <option>Low</option>
        </select>
      </label>
      <label>
        Sort by
        <select name="sort" defaultValue={filters.sort}>
          {Object.entries(sortOptions).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
      <select name="asc" aria-label="Direction" defaultValue={filters.asc}>
        <option value="true">Ascending</option>
        <option value="false">Descending</option>
      </select>
      <button className="primary">Apply filters</button>
      <button type="button" onClick={() => nav("All requests")}>
        Clear filters
      </button>
    </form>
  );
}

export function ViewOptionsPanel({
  filters,
  saved,
  save,
  go,
  open,
  exportCsv,
}: {
  filters: Filters;
  saved: Record<string, Filters>;
  save: (views: Record<string, Filters>) => void;
  go: (changes: Partial<Filters>) => void;
  open: (popup: string) => void;
  exportCsv: () => void;
}) {
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const input = e.currentTarget.querySelector("input")!,
            name = input.value.trim();
          if (!name) return;
          if (builtInViews.includes(name)) {
            input.setCustomValidity(
              "Choose a name different from the built-in views.",
            );
            e.currentTarget.reportValidity();
            return;
          }
          const views = {
            ...saved,
            [name]: { ...filters, view: name, id: "", page: "0" },
          };
          save(views);
          go(views[name]);
        }}
      >
        <label>
          Save these filters
          <input
            name="name"
            onInput={(e) => e.currentTarget.setCustomValidity("")}
            placeholder="View name"
            maxLength={28}
            required
          />
        </label>
        <button className="primary">Save view</button>
      </form>
      {Object.keys(saved).map((name) => (
        <button
          key={name}
          onClick={() => {
            const views = { ...saved };
            delete views[name];
            save(views);
          }}
        >
          Remove “{name}”
        </button>
      ))}
      <button onClick={() => open("Insights")}>
        <ChartNoAxesCombined />
        Insights
      </button>
      <button onClick={exportCsv}>
        <Download />
        Export results as CSV
      </button>
    </>
  );
}

/** Reviewers never see drafts. */
const visibleStatuses = (user: User) =>
  statuses.filter((s) => user.role === "Creator" || s !== "Draft");
