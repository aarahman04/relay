// Client-side view state: URL filters, built-in views, labels and demo accounts.
import { Role, Status, statuses } from "../lib/workflow";

export const defaults = {
  q: "",
  status: "",
  page: "0",
  size: "8",
  sort: "updated",
  asc: "false",
  since: "",
  priority: "",
  view: "Overview",
  id: "",
};
export type Filters = typeof defaults;

export const pageSizes = [6, 8, 12, 25, 50];

/** Reviewer home: oldest submissions first. */
export const reviewQueue = {
  view: "Pending approvals",
  status: "Submitted",
  sort: "submitted",
  asc: "true",
};

export const homeView = (role: Role) =>
  role === "Creator" ? "Overview" : reviewQueue.view;

/** Filters for a fresh start in a role's home view. */
export const homeFilters = (role: Role): Filters => ({
  ...defaults,
  ...(role === "Reviewer" ? reviewQueue : {}),
});

/** Filters for a named view such as "Drafts", "All requests" or the queue. */
export function viewFilters(view: string, size: string): Filters {
  const queue = view === reviewQueue.view;
  return {
    ...defaults,
    view,
    size,
    status: statuses.includes(view as Status)
      ? view
      : queue
        ? reviewQueue.status
        : "",
    sort: queue ? reviewQueue.sort : defaults.sort,
    asc: queue ? reviewQueue.asc : defaults.asc,
  };
}

export const builtInViews = [
  "Overview",
  "All requests",
  "Filtered requests",
  "Pending approvals",
  ...statuses,
];

/** The API status Submitted reads as "Awaiting approval". */
export const label = (status: string) =>
  status === "Submitted" ? "Awaiting approval" : status;

export const sortOptions = {
  updated: "Last updated",
  created: "Created",
  submitted: "Submitted",
  title: "Title",
};

/** Filters from the current URL, with invalid paging reset. */
export function readFilters(): Filters {
  const params = new URLSearchParams(location.search),
    filters = { ...defaults };
  for (const k of Object.keys(filters) as (keyof Filters)[])
    if (params.has(k)) filters[k] = params.get(k)!;
  if (!pageSizes.includes(+filters.size)) filters.size = defaults.size;
  if (!/^\d{1,5}$/.test(filters.page)) filters.page = "0";
  return filters;
}

export const demoAccounts = [
  { id: "alex", name: "Alex Morgan", role: "Creator" },
  { id: "jamie", name: "Jamie Lee", role: "Reviewer" },
  { id: "sam", name: "Sam Li", role: "Reviewer" },
] as const;
