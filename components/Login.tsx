import { useState } from "react";
import { call } from "./shared";
import { demoAccounts } from "./views";
export function Login({ mode, done }: { mode: string; done: () => void }) {
  const [error, E] = useState(""),
    [busy, B] = useState(false);
  return (
    <form
      className="login"
      onSubmit={async (e) => {
        e.preventDefault();
        B(true);
        try {
          const u = await call(
            "session",
            "POST",
            Object.fromEntries(new FormData(e.currentTarget)),
          );
          sessionStorage.reviewer = String(u.role === "Reviewer");
          done();
        } catch (e) {
          E((e as Error).message);
        } finally {
          B(false);
        }
      }}
    >
      <section>
        <h1>Relay</h1>
        <p>Request workspace</p>
      </section>
      <h3>{mode === "demo" ? "Choose a demo account" : "Sign in"}</h3>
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
