import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { categories, Form, Item, start } from "../lib/workflow";
import { Modal, call, Dashboard } from "./shared";
type Suggestion = Form & { missing: string[] };
const templates = {
  Software: "License or subscription, number of seats, cost and business need:",
  Travel: "Destination, dates, estimated expenses and reason for travel:",
  Equipment: "Equipment model, quantity, price and intended use:",
  Training: "Course, provider, cost and learning goals:",
};
const sampleNotes =
  "Urgent: need 2 monitors for a new hire, USD 400 total, deliver by 2026-12-28.";
const example: Form = {
  ...start,
  title: "Two monitors for a new hire",
  description:
    "Please order two monitors for the new hire’s workstation. The total budget is USD 400.",
  category: "Equipment",
  priority: "High",
  amount: "USD 400",
  quantity: "2",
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
    [operation, setOperation] = useState<"save" | "extract" | null>(null),
    [error, E] = useState(""),
    [stored, S] = useState(false);
  const title = useRef<HTMLInputElement>(null);
  const busy = operation !== null;
  const extracting = operation === "extract";
  const details = useRef<HTMLDetailsElement>(null);
  const showExample =
    !item &&
    !notes &&
    !result &&
    Object.entries(start).every(
      ([key, value]) => form[key as keyof Form] === value,
    );
  useEffect(() => {
    title.current?.focus();
  }, []);
  function fillExample() {
    set(example);
    if (details.current) details.current.open = true;
    title.current?.focus();
  }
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
  async function run(action: "extract" | "save", fn: () => Promise<void>) {
    setOperation(action);
    E("");
    try {
      await fn();
    } catch (e) {
      E((e as Error).message);
    } finally {
      setOperation(null);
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
          run("save", async () => {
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
            <details className="notes">
              <summary>Create from notes</summary>
              {!notes && (
                <button type="button" onClick={() => N(sampleNotes)}>
                  Use sample notes
                </button>
              )}
              <textarea
                aria-label="Notes"
                value={notes}
                maxLength={8000}
                onChange={(e) => {
                  N(e.target.value);
                  R(undefined);
                }}
              />
              <div role="status">
                {extracting ? (
                  <p className="callout aiProgress">
                    <LoaderCircle aria-hidden="true" />
                    Local AI is turning your notes into a request preview…
                  </p>
                ) : (
                  result &&
                  "AI preview ready. Review the fields before applying."
                )}
              </div>
              {!extracting && !result && (
                <button
                  className="primary"
                  type="button"
                  disabled={!notes.trim()}
                  onClick={() =>
                    run("extract", async () =>
                      R(await call("extract", "POST", { notes })),
                    )
                  }
                >
                  <Sparkles aria-hidden="true" /> Generate preview with AI
                </button>
              )}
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
              ref={title}
              placeholder={showExample ? example.title : "What do you need?"}
              aria-describedby={showExample ? "example-hint" : undefined}
              onKeyDown={(event) => {
                if (
                  showExample &&
                  event.key === "Tab" &&
                  !event.shiftKey &&
                  !event.ctrlKey &&
                  !event.altKey &&
                  !event.metaKey
                ) {
                  event.preventDefault();
                  fillExample();
                }
              }}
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
              placeholder={
                showExample
                  ? example.description
                  : "Explain the request and why it matters."
              }
              value={form.description}
              onChange={(e) => apply("description", e.target.value)}
            />
          </label>
          <div className="bar template">
            {showExample && (
              <button
                type="button"
                className="outline"
                id="example-hint"
                onClick={fillExample}
              >
                Fill example <kbd>Tab</kbd>
              </button>
            )}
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
          <details className="extras" ref={details}>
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
