import { useState } from "react";
import { call } from "./shared";
import { demoAccounts } from "./views";
export function Login({
  mode,
  demo,
  sideBySide,
  done,
}: {
  mode: string;
  demo: boolean;
  sideBySide: () => void;
  done: () => void;
}) {
  const [error, E] = useState(""),
    [busy, B] = useState(false);
  async function signIn(input: unknown) {
    B(true);
    try {
      const u = await call("session", "POST", input);
      sessionStorage.reviewer = String(u.role === "Reviewer");
      done();
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  // A hosted site with PUBLIC_DEMO: one click per demo account, no password.
  const quick = demo && mode !== "demo";
  return (
    <form
      className="login"
      onSubmit={(e) => {
        e.preventDefault();
        signIn(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <section>
        <h1>Relay</h1>
        <p>Request workspace</p>
      </section>
      {quick && (
        <div className="quick">
          <h3>Try the demo</h3>
          {demoAccounts
            .filter((a) => a.id !== "sam")
            .map((a) => (
              <button
                type="button"
                key={a.id}
                className={a.role === "Creator" ? "primary" : "outline"}
                disabled={busy}
                onClick={() => signIn({ person: a.id })}
              >
                Continue as {a.name} · {a.role}
              </button>
            ))}
          <button
            type="button"
            className="outline"
            disabled={busy}
            onClick={sideBySide}
          >
            Open both side by side
          </button>
          <p>Shared demo accounts: no password, data visible to everyone.</p>
        </div>
      )}
      <h3>
        {mode === "demo"
          ? "Choose a demo account"
          : quick
            ? "Or sign in with your account"
            : "Sign in"}
      </h3>
      {mode === "supabase" ? (
        <label>
          Email
          <input required type="email" name="email" autoComplete="username" />
        </label>
      ) : (
        <select aria-label="Account" name="person">
          {demoAccounts
            // Password mode has one account per role.
            .filter((a) => mode === "demo" || a.id !== "sam")
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {a.role}
              </option>
            ))}
        </select>
      )}
      {mode !== "demo" && (
        <label>
          Password
          <input
            required
            type="password"
            name="password"
            autoComplete="current-password"
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="primary">
        Continue
      </button>
    </form>
  );
}
