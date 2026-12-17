import { useEffect, useState } from "react";
import { categories, Form, Item, start } from "../lib/workflow";
import { Modal, call, Dashboard } from "./shared";
type Suggestion = Form & { missing: string[] };
const templates = {
  Software: "License or subscription, number of seats, cost and business need:",
  Travel: "Destination, dates, estimated expenses and reason for travel:",
  Equipment: "Equipment model, quantity, price and intended use:",
  Training: "Course, provider, cost and learning goals:",
};
export function Editor({
  data,
  item,
  copy,
  close,
  saved,
}: {
  data: Dashboard;
  item?: Item;
  copy?: boolean;
  close: () => void;
  saved: (i: Item) => void;
}) {
  const edit = item && !copy ? item : undefined;
  const storage =
    "relay:" +
    data.user.id +
    ":" +
    (copy ? "copy" : "draft") +
    (item?.id || "new") +
    "-" +
    (item?.version || 0);
  const [base] = useState(() => {
    const cached = sessionStorage.getItem(storage);
    return cached
      ? JSON.parse(cached)
      : {
          key: crypto.randomUUID(),
          form: item
            ? {
                ...start,
                ...item.details,
                title: item.title,
                description: item.description,
              }
            : start,
        };
  });
  const [form, set] = useState<Form>(base.form),
    [notes, N] = useState(""),
    [result, R] = useState<Suggestion>(),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [stored, S] = useState(false);
  useEffect(() => {
    try {
      sessionStorage.setItem(storage, JSON.stringify({ key: base.key, form }));
      S(true);
    } catch {
      S(false);
    }
  }, [form]);
  function apply(k: keyof Form, v: string) {
    set({ ...form, [k]: v });
  }
  async function run(fn: () => Promise<void>) {
    B(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  return (
    <Modal
      wide
      name={edit ? "Edit draft" : copy ? "Duplicate request" : "New request"}
      close={() => {
        if (!busy && (stored || confirm("Discard changes?"))) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const send =
            (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
            "send";
          const path = send ? "requests?submit=true" : "requests";
          run(async () => {
            const row = edit
              ? await call(path, "PUT", {
                  id: edit.id,
                  version: edit.version,
                  draft: form,
                })
              : await call(path, "POST", form, base.key);
            sessionStorage.removeItem(storage);
            saved(row);
          });
        }}
      >
        <p className="hint">
          Submit to send this to a reviewer, or save a private draft to finish
          later or add a file.
        </p>
        <fieldset disabled={busy}>
          {data.ai && (
            <details>
              <summary>Create from notes</summary>
              <textarea
                aria-label="Notes"
                value={notes}
                maxLength={8000}
                onChange={(e) => N(e.target.value)}
              />
              <button
                type="button"
                disabled={!notes.trim()}
                onClick={() =>
                  run(async () => R(await call("extract", "POST", { notes })))
                }
              >
                Preview using OpenAI
              </button>
              {result && (
                <div className="callout">
                  {Object.entries(result).map(
                    ([key, value]) =>
                      value.length > 0 && (
                        <p key={key}>
                          <strong>{key}</strong>{" "}
                          {Array.isArray(value) ? value.join(" ") : value}
                        </p>
                      ),
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const { missing, ...suggestion } = result;
                      set(suggestion);
                      R(undefined);
                    }}
                  >
                    Replace fields with suggestion
                  </button>
                </div>
              )}
            </details>
          )}
          <label>
            Title
            <input
              required
              maxLength={120}
              placeholder="What do you need?"
              autoFocus
              value={form.title}
              onChange={(e) => apply("title", e.target.value)}
            />
          </label>
          <label>
            Description
            <textarea
              required
              maxLength={4000}
              placeholder="Explain the request and why it matters."
              value={form.description}
              onChange={(e) => apply("description", e.target.value)}
            />
          </label>
          <div className="bar template">
            <select
              aria-label="Use a template"
              value=""
              onChange={(e) => {
                const category = e.target.value as keyof typeof templates;
                if (!form.description || confirm("Replace the description?"))
                  set({ ...form, category, description: templates[category] });
              }}
            >
              <option disabled value="">
                Use a template
              </option>
              {Object.keys(templates).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          <details className="extras">
            <summary>
              Additional details <span>Optional</span>
            </summary>
            <div className="pair">
              {(["category", "priority"] as const).map((k) => (
                <label key={k}>
                  {k}
                  <select
                    value={form[k]}
                    onChange={(e) => apply(k, e.target.value)}
                  >
                    {(k === "category"
                      ? categories
                      : ["Low", "Normal", "High"]
                    ).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              ))}
              {(["due", "amount", "department", "quantity"] as const).map(
                (k) => (
                  <label key={k}>
                    {k === "due" ? "Needed by" : k}
                    <input
                      type={k === "due" ? "date" : "text"}
                      placeholder={
                        k === "amount" ? "Include currency" : "Optional"
                      }
                      maxLength={k === "department" ? 80 : 48}
                      value={form[k]}
                      onChange={(e) => apply(k, e.target.value)}
                    />
                  </label>
                ),
              )}
            </div>
            <label>
              Justification
              <input
                maxLength={600}
                value={form.justification}
                onChange={(e) => apply("justification", e.target.value)}
              />
            </label>
          </details>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="dock compose">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (confirm("Discard your local changes?")) {
                sessionStorage.removeItem(storage);
                close();
              }
            }}
          >
            Discard
          </button>
          <button
            className="outline"
            disabled={busy || !form.title.trim() || !form.description.trim()}
          >
            {edit ? "Save changes" : "Save draft"}
          </button>
          <button
            className="primary"
            value="send"
            disabled={busy || !form.title.trim() || !form.description.trim()}
          >
            Submit for review
          </button>
        </div>
      </form>
    </Modal>
  );
}
