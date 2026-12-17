"use client";
import { useState, useEffect, useRef } from "react";
import { Plus, ArrowUpRight } from "lucide-react";
import { Header, RolePicker, Guide } from "../components/Workspace";
import { Item } from "../lib/workflow";
import { actingAs, call, Modal } from "../components/shared";
import { SplitDemo } from "../components/SplitDemo";
import { RuleCheck } from "../components/RuleCheck";
import { Table } from "../components/Table";
import { Details } from "../components/Details";
import { Editor } from "../components/Editor";
import { Login } from "../components/Login";
import {
  AccountPanel,
  CommandsPanel,
  FiltersPanel,
  InsightsPanel,
  NotificationsPanel,
  ViewOptionsPanel,
} from "../components/Panels";
import { exportCsv } from "../components/csv";
import { useDashboard } from "../components/useDashboard";
import {
  defaults,
  demoAccounts,
  Filters,
  homeFilters,
  homeView,
  readFilters,
  reviewQueue,
  viewFilters,
} from "../components/views";

export default function Page() {
  const [mode, setMode] = useState(""),
    [needsLogin, setNeedsLogin] = useState(false),
    // Demo only: show creator and reviewer side by side instead of one view.
    [split, setSplit] = useState(false),
    // Demo accounts and tools are on: the local demo, or PUBLIC_DEMO online.
    [demo, setDemo] = useState(false),
    // Demo only: the strip that points visitors at the extra demo tools.
    [tips, setTips] = useState(false),
    [filters, setFilters] = useState(defaults),
    // Name of the open dialog, or "" when none is open.
    [popup, setPopup] = useState(""),
    [toastText, setToastText] = useState(""),
    [dark, setDark] = useState(false),
    // Request opened in the editor, if editing or duplicating.
    [editing, setEditing] = useState<Item>(),
    [savedViews, setSavedViews] = useState<Record<string, Filters>>({}),
    // Newest notification ID the user has opened.
    [seenId, setSeenId] = useState(0),
    // Decision to preselect when a row's Approve/Reject/Submit opens details.
    [intent, setIntent] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const { data, error, setError, reload, reset } = useDashboard(
    filters,
    !!mode && !needsLogin && !split,
    (next) => {
      if (
        next.user.role === "Reviewer" &&
        filters.view === "Overview" &&
        !filters.id
      ) {
        go({ ...filters, ...reviewQueue }, true);
        return true;
      }
      const page = +filters.page,
        size = +filters.size;
      if (page > 0 && page * size >= next.total) {
        go(
          { page: String(Math.max(0, Math.ceil(next.total / size) - 1)) },
          true,
        );
        return true;
      }
      return false;
    },
  );
  const user = data?.user,
    creator = user?.role === "Creator",
    storageKey = "views:" + user?.id;

  function toast(message: string) {
    setToastText(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastText(""), 4000);
  }
  /** Applies filter changes, records them in the URL and closes dialogs. */
  function go(changes: Partial<Filters>, replace = false) {
    const next = {
      ...filters,
      // Opening a request keeps the page; any other change starts at page 1.
      page: changes.id !== undefined ? filters.page : "0",
      ...changes,
    };
    const params = new URLSearchParams(
      Object.entries(next).filter(
        ([k, v]) => v !== defaults[k as keyof Filters],
      ),
    );
    // Typing in search replaces history so Back skips each keystroke.
    history[
      replace || (changes.q !== undefined && !changes.view)
        ? "replaceState"
        : "pushState"
    ](null, "", location.pathname + (params.size ? "?" + params : ""));
    setFilters(next);
    setPopup("");
  }
  const nav = (view: string) => go(viewFilters(view, filters.size));
  function open(name: string) {
    // A demo pane is fixed to one account.
    if (actingAs && ["Account", "Switch role"].includes(name)) return;
    if (name === "Side by side") {
      localStorage.relayLayout = "split";
      return setSplit(true);
    }
    if (name === "Notifications" && data) {
      const newest = data.alerts[0]?.id || 0;
      setSeenId(newest);
      localStorage.setItem(storageKey + "seen", String(newest));
    }
    setPopup(name);
  }
  /** Clears everything tied to the previous user. */
  function forgetUser() {
    reset();
    setIntent("");
    setSavedViews({});
    setSeenId(0);
    setEditing(undefined);
  }
  function expired() {
    forgetUser();
    setPopup("");
    setNeedsLogin(true);
    setError("");
  }
  function create() {
    setEditing(undefined);
    open("New request");
  }

  useEffect(() => {
    setFilters(readFilters());
    setDark(localStorage.relayTheme === "dark");
    const back = () => {
      setIntent("");
      setFilters(readFilters());
      setPopup("");
    };
    // Keep demo panes on the same theme when another one toggles it.
    const theme = (e: StorageEvent) => {
      if (e.key === "relayTheme") setDark(e.newValue === "dark");
    };
    window.addEventListener("storage", theme);
    window.addEventListener("popstate", back);
    window.addEventListener("expired", expired);
    call("session")
      .then((session) => {
        setDemo(session.demo);
        setSplit(
          session.demo &&
            !actingAs &&
            // A shared request link opens that request in the single view.
            !new URLSearchParams(location.search).has("id") &&
            localStorage.relayLayout === "split",
        );
        setTips(
          session.demo &&
            !actingAs &&
            localStorage.relayTips !== "hidden",
        );
        setMode(session.mode);
      })
      .catch((e) => setError(e.message));
    return () => {
      window.removeEventListener("storage", theme);
      window.removeEventListener("popstate", back);
      window.removeEventListener("expired", expired);
    };
  }, []);
  useEffect(() => {
    if (mode) document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark, mode]);
  useEffect(() => {
    if (user) {
      setSavedViews(JSON.parse(localStorage.getItem(storageKey) || "{}"));
      setSeenId(Number(localStorage.getItem(storageKey + "seen") || 0));
    }
  }, [storageKey]);
  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      if (!data || popup || filters.id) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        open("Commands");
      }
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey)
        return;
      if (e.key === "/") {
        e.preventDefault();
        document.querySelector<HTMLInputElement>("[type=search]")?.focus();
      }
      if (e.key === "n" && creator) create();
    }
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  });

  if (split)
    return (
      <SplitDemo
        single={() => {
          localStorage.relayLayout = "single";
          setSplit(false);
        }}
      />
    );
  if (needsLogin)
    return (
      <Login
        mode={mode}
        demo={demo}
        sideBySide={() => open("Side by side")}
        done={() => {
          go(
            {
              ...homeFilters(
                sessionStorage.reviewer === "true" ? "Reviewer" : "Creator",
              ),
              // Keep a request link that sent the user to sign in.
              id: filters.id,
            },
            true,
          );
          setNeedsLogin(false);
        }}
      />
    );
  if (!data || !user)
    return error ? (
      <div className="login">
        <p role="alert">{error}</p>
        <button onClick={() => location.reload()}>Retry</button>
      </div>
    ) : (
      <div className="loading" role="status">
        Opening Relay…
      </div>
    );

  const unread = data.alerts.filter((a) => a.id > seenId).length;
  const home = homeView(user.role);
  const queue = filters.status === reviewQueue.status;

  return (
    <>
      <Header
        user={user}
        mode={
          actingAs
            ? "pane"
            : // Real accounts on a public demo keep the normal Account menu.
              demo && demoAccounts.some((a) => a.id === user.id)
              ? "demo"
              : mode
        }
        home={home}
        nav={nav}
        open={open}
        dark={dark}
        theme={(v) => {
          localStorage.relayTheme = v ? "dark" : "light";
          setDark(v);
        }}
        unread={unread}
      />
      <main className="wrap">
        {tips && (
          <aside className="demoTips" aria-label="Demo tips">
            <strong>This is a demo. Try these too:</strong>
            <button className="primary" onClick={() => open("Side by side")}>
              Side-by-side view
            </button>
            <span>creator and reviewer on one screen, updating live</span>
            <button className="outline" onClick={() => open("Test the rules")}>
              Test the rules
            </button>
            <span>watch the server refuse forbidden actions</span>
            <button className="outline" onClick={() => open("Switch role")}>
              Switch role
            </button>
            <span>become a reviewer</span>
            <button
              className="hide"
              aria-label="Hide demo tips"
              onClick={() => {
                localStorage.relayTips = "hidden";
                setTips(false);
              }}
            >
              ×
            </button>
          </aside>
        )}
        <section className="banner">
          <h1>
            {creator
              ? "My requests"
              : queue
                ? "Pending approvals"
                : filters.view === "Decision history"
                  ? "Decision history"
                  : "Review requests"}
          </h1>
          <p>
            {creator
              ? "Save a private draft or send a request for approval."
              : queue
                ? "Review each submission and approve it or explain why you’re rejecting it."
                : "See past decisions and read the feedback on each request."}
          </p>
          {creator ? (
            <button className="primary" onClick={create}>
              <Plus />
              New request
            </button>
          ) : queue ? (
            <button
              className="outline"
              onClick={() =>
                go({
                  ...defaults,
                  view: "Decision history",
                  status: "Approved,Rejected",
                })
              }
            >
              Decision history <ArrowUpRight />
            </button>
          ) : (
            <button className="primary" onClick={() => nav(home)}>
              Pending approvals
            </button>
          )}
        </section>
        {data.metrics.urgent > 0 && (
          <button className="callout" onClick={() => nav("Submitted")}>
            {data.metrics.urgent} pending with deadlines within two days or
            overdue <ArrowUpRight />
          </button>
        )}
        {error && (
          <p role="alert">
            {error}
            <button onClick={reload}>Retry refresh</button>
          </p>
        )}
        <Table
          act={(id, action) => {
            setIntent(action);
            go({ id: String(id) });
          }}
          data={data}
          f={filters}
          go={go}
          modal={open}
          nav={nav}
          saved={savedViews}
        />
      </main>
      {filters.id && !popup && (
        <Details
          key={filters.id}
          id={Number(filters.id)}
          data={data}
          notify={toast}
          initial={intent}
          demo={demo && !actingAs}
          switchRole={() => open("Switch role")}
          close={() => {
            setIntent("");
            go({ id: "" }, true);
          }}
          edit={(item, copy) => {
            setEditing(item);
            setPopup(copy ? "Duplicate" : "Edit");
          }}
          done={(message, next) => {
            setIntent("");
            toast(message);
            // "Confirm & next" opens the next submission this reviewer can decide.
            const row = next
              ? data.items.find(
                  (i) =>
                    String(i.id) !== filters.id &&
                    i.status === "Submitted" &&
                    !i.voted,
                )
              : null;
            go({ id: row ? String(row.id) : "" }, true);
          }}
        />
      )}
      {["New request", "Duplicate", "Edit"].includes(popup) ? (
        <Editor
          data={data}
          item={editing}
          copy={popup === "Duplicate"}
          close={() => setPopup("")}
          saved={(item) => {
            setIntent("");
            toast(
              item.status === "Submitted"
                ? "Sent for approval"
                : "Saved as a private draft",
            );
            go({ id: String(item.id) }, true);
          }}
        />
      ) : (
        popup && (
          <Modal name={popup} close={() => setPopup("")}>
            {popup === "Account" && (
              <AccountPanel
                user={user}
                demo={demo}
                signedOut={expired}
                failed={(message) => {
                  setPopup("");
                  setError(message);
                }}
              />
            )}
            {popup === "Notifications" && (
              <NotificationsPanel
                data={data}
                show={(id) => go({ id: String(id) })}
              />
            )}
            {popup === "Commands" && (
              <CommandsPanel
                creator={creator}
                home={home}
                create={create}
                nav={nav}
              />
            )}
            {popup === "How it works" && (
              <Guide
                demo={demo && !actingAs}
                creator={creator}
                open={open}
                create={create}
              />
            )}
            {popup === "Switch role" && (
              <RolePicker
                user={user}
                done={(next) => {
                  forgetUser();
                  go(homeFilters(next.role), true);
                  toast("Switched to " + next.name + " · " + next.role);
                }}
              />
            )}
            {popup === "Switch role" && mode !== "demo" && (
              <button
                className="outline"
                onClick={() =>
                  call("session", "DELETE")
                    .then(expired)
                    .catch((e) => setError(e.message))
                }
              >
                Sign out
              </button>
            )}
            {popup === "Insights" && <InsightsPanel data={data} nav={nav} />}
            {popup === "Test the rules" && <RuleCheck />}
            {popup === "Filters" && (
              <FiltersPanel user={user} filters={filters} go={go} nav={nav} />
            )}
            {popup === "View options" && (
              <ViewOptionsPanel
                filters={filters}
                saved={savedViews}
                save={(views) => {
                  setSavedViews(views);
                  localStorage.setItem(storageKey, JSON.stringify(views));
                }}
                go={go}
                open={open}
                exportCsv={() =>
                  exportCsv(filters)
                    .catch((e) => setError((e as Error).message))
                    .finally(() => setPopup(""))
                }
              />
            )}
          </Modal>
        )
      )}
      {toastText && <output role="status">{toastText}</output>}
    </>
  );
}
