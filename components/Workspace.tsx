import { useState } from "react";
import {
  Bell,
  BookOpen,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CircleCheck,
  CircleX,
  Clock3,
  Files,
  FilePenLine,
  Moon,
  Sun,
  Inbox,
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
        <Inbox />
        Requests
      </button>
      <button
        onClick={() => {
          open("How it works");
          setMenu(false);
        }}
      >
        <BookOpen />
        How it works
      </button>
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
        <button className="logo" onClick={() => nav(home)}>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path
              d="M0 5h22a7 7 0 0 1 0 14h-5l-5-6h9a1.5 1.5 0 0 0 0-3H4ZM0 13h8l12 15h-8Z"
              fill="currentColor"
            />
            <path d="M16 20h8l7 8h-8z" fill="#44b487" />
          </svg>
          Relay
        </button>
        <nav>{links}</nav>
        {menu && (
          <>
            <div className="shade" onClick={() => setMenu(false)} />
            <div className="mobileMenu">{links}</div>
          </>
        )}
        <div className="sideTools">
          {mode === "demo" && (
            <button
              className="switch outline"
              onClick={() => open("Switch role")}
            >
              <ArrowLeftRight />
              Switch role
            </button>
          )}
          {mode === "demo" && (
            <button
              className="switch outline sideBySide"
              onClick={() => open("Side by side")}
            >
              <Columns2 />
              Side by side
            </button>
          )}
          <div className="theme" role="group" aria-label="Appearance">
            <button
              title="Light mode"
              aria-label="Light mode"
              aria-pressed={!dark}
              onClick={() => theme(false)}
            >
              <Sun />
            </button>
            <button
              title="Dark mode"
              aria-label="Dark mode"
              aria-pressed={dark}
              onClick={() => theme(true)}
            >
              <Moon />
            </button>
          </div>
          <button
            aria-label="Notifications"
            title="Notifications"
            className="bell"
            onClick={() => open("Notifications")}
          >
            <Bell />
            {unread > 0 && <span>{unread}</span>}
          </button>
          <button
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
        </div>
      </div>
    </header>
  );
}
export function RolePicker({
  user,
  done,
}: {
  user: User;
  done: (u: User) => void;
}) {
  const [busy, set] = useState(false),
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
          disabled={busy || id === user.id}
          onClick={async () => {
            set(true);
            try {
              const u = await call("session", "POST", { person: id });
              done(u);
            } catch (e) {
              fail((e as Error).message);
              set(false);
            }
          }}
        >
          <Avatar name={name} />
          <span>
            {name}
            <sub>{role}</sub>
          </span>
          {id === user.id ? <Check /> : <ArrowRight />}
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
              ? "Choose Switch role, then Jamie Lee, the Reviewer. "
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
