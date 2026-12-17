import { useState } from "react";
import {
  Bell,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CircleCheck,
  CircleX,
  Clock3,
  Files,
  FilePenLine,
  Moon,
  LoaderCircle,
  Sun,
  ArrowRight,
  ArrowLeftRight,
  Columns2,
  Menu,
  X,
} from "lucide-react";
import { User } from "../lib/workflow";
import { call } from "./shared";
import { demoAccounts } from "./views";
export function Avatar({ name }: { name: string }) {
  return (
    <b className="avatar" aria-hidden="true">
      {name
        .split(" ")
        .map((x) => x[0])
        .join("")
        .slice(0, 2)}
    </b>
  );
}
export function Wordmark() {
  return (
    <>
      {" "}
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path
          d="M0 5h22a7 7 0 0 1 0 14h-5l-5-6h9a1.5 1.5 0 0 0 0-3H4ZM0 13h8l12 15h-8Z"
          fill="currentColor"
        />
        <path d="M16 20h8l7 8h-8z" fill="#44b487" />
      </svg>
      Relay
    </>
  );
}
export function Header({
  user,
  mode,
  home,
  nav,
  open,
  dark,
  theme,
  unread,
}: {
  user: User;
  mode: string;
  home: string;
  nav: (s: string) => void;
  open: (s: string) => void;
  dark: boolean;
  theme: (v: boolean) => void;
  unread: number;
}) {
  const [menu, setMenu] = useState(false);
  const links = (
    <>
      <button
        className="current"
        onClick={() => {
          nav(home);
          setMenu(false);
        }}
      >
        Requests
      </button>
      <button
        onClick={() => {
          open("How it works");
          setMenu(false);
        }}
      >
        How it works
      </button>
      {mode === "demo" && (
        <button
          onClick={() => {
            setMenu(false);
            open("Test the rules");
          }}
        >
          Test the rules
        </button>
      )}
    </>
  );
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape") setMenu(false);
      }}
    >
      <div className="wrap mast">
        <button
          className="compact"
          aria-label="Menu"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
        {mode === "pane" ? (
          <button className="paneIdentity" onClick={() => nav(home)}>
            <Avatar name={user.name} />
            <span>
              {user.name}
              <sub>{user.role}</sub>
            </span>
          </button>
        ) : (
          <button className="logo" onClick={() => nav(home)}>
            <Wordmark />
          </button>
        )}
        <nav>{links}</nav>
        {menu && (
          <>
            <div className="shade" onClick={() => setMenu(false)} />
            <div className="mobileMenu">
              {links}
              {mode === "demo" && (
                <button
                  onClick={() => {
                    setMenu(false);
                    open("Side by side");
                  }}
                >
                  Side by side
                </button>
              )}
            </div>
          </>
        )}
        <div className="sideTools">
          {mode === "demo" && (
            <button className="sideBySide" onClick={() => open("Side by side")}>
              <Columns2 /> Side by side
            </button>
          )}
          <button
            className="appearance"
            title={dark ? "Light mode" : "Dark mode"}
            aria-label={dark ? "Light mode" : "Dark mode"}
            onClick={() => theme(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            aria-label="Notifications"
            title="Notifications"
            className="bell"
            onClick={() => open("Notifications")}
          >
            <Bell />
            {unread > 0 && <span>{unread}</span>}
          </button>
          {mode !== "pane" && (
            <button
              aria-label={user.name + " " + user.role}
              className="profile"
              title={mode === "demo" ? "Switch demo role" : "Account"}
              onClick={() => open(mode === "demo" ? "Switch role" : "Account")}
            >
              <Avatar name={user.name} />
              <span>
                {user.name}
                <sub>{user.role}</sub>
              </span>
              <ChevronDown />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
export function RolePicker({
  user,
  done,
  onPending,
}: {
  user: User;
  done: (u: User) => Promise<void>;
  onPending: (pending: boolean) => void;
}) {
  const [pending, setPending] = useState(""),
    [error, fail] = useState("");
  return (
    <>
      <p>
        Try both sides of the workflow in this demo. Each account has its own
        permissions.
      </p>
      {demoAccounts.map(({ id, name, role }) => (
        <button
          className="person"
          key={id}
          aria-current={id === user.id}
          aria-busy={pending === id}
          disabled={!!pending || id === user.id}
          onClick={async () => {
            setPending(id);
            onPending(true);
            fail("");
            try {
              const u = await call("session", "POST", { person: id });
              await done(u);
            } catch (e) {
              fail((e as Error).message);
              setPending("");
            } finally {
              onPending(false);
            }
          }}
        >
          <Avatar name={name} />
          <span>
            {name}
            <sub>{role}</sub>
          </span>
          {pending === id ? (
            <LoaderCircle />
          ) : id === user.id ? (
            <Check />
          ) : (
            <ArrowRight />
          )}
        </button>
      ))}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
export function Guide({
  demo,
  creator,
  open,
  create,
}: {
  demo: boolean;
  creator: boolean;
  open: (s: string) => void;
  create: () => void;
}) {
  return (
    <>
      <ol className="guide">
        <li>
          <strong>Start as a Creator</strong>
          <p>
            Choose New request. Enter a title and description, then select
            Submit for review. Choose Save draft instead to keep it private.
          </p>
        </li>
        <li>
          <strong>If you saved a draft</strong>
          <p>
            Open the draft, select Submit request and confirm. You can cancel a
            draft or a submitted request before a decision.
          </p>
        </li>
        <li>
          <strong>Review the submission</strong>
          <p>
            {demo
              ? "Open your profile and choose Jamie Lee, the Reviewer. "
              : "Sign in as a Reviewer. "}
            Open the submitted request in Pending approvals. Approve it or enter
            a reason to reject it, then confirm.
          </p>
        </li>
        <li>
          <strong>Check the outcome</strong>
          <p>
            {demo ? "Switch back to Alex Morgan. " : ""}Open the request to read
            Activity. Decisions are final. You can duplicate a rejected request
            to try again.
          </p>
        </li>
      </ol>
      <details>
        <summary>Keyboard shortcuts</summary>
        <p>
          Ctrl or ⌘ + K opens commands. Press / to search or N for a new
          request. Reviewers can press A or R, then confirm.
        </p>
      </details>
      <div className="dock">
        {demo && (
          <button className="outline" onClick={() => open("Switch role")}>
            <ArrowLeftRight />
            Switch role
          </button>
        )}
        {creator && (
          <button className="primary" onClick={create}>
            New request
          </button>
        )}
      </div>
    </>
  );
}
