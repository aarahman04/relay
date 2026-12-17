import { useState } from "react";
import { demoAccounts } from "./views";
import { Modal } from "./shared";
import { RuleCheck } from "./RuleCheck";

const reviewers = demoAccounts.filter((a) => a.role === "Reviewer");

/**
 * Demo-only layout: the creator and a reviewer side by side, each in its own
 * pane acting as that account (see `actingAs` in shared.tsx). On narrow
 * screens the panes become tabs; both stay loaded.
 */
export function SplitDemo({ single }: { single: () => void }) {
  const [reviewer, setReviewer] = useState<string>(reviewers[0].id),
    [shown, setShown] = useState<"creator" | "reviewer">("creator"),
    [rules, setRules] = useState(false);
  const panes = [
    { side: "creator" as const, id: "alex", label: "Creator · Alex Morgan" },
    {
      side: "reviewer" as const,
      id: reviewer,
      label:
        "Reviewer · " + reviewers.find((r) => r.id === reviewer)!.name,
    },
  ];
  return (
    <div className="split">
      <div className="splitBar">
        <strong>Relay demo</strong>
        <span>
          Both sides of the workflow at once. Changes in one pane show up in
          the other.
        </span>
        <label>
          Reviewer
          <select value={reviewer} onChange={(e) => setReviewer(e.target.value)}>
            {reviewers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <button className="outline" onClick={() => setRules(true)}>
          Test the rules
        </button>
        <button className="outline" onClick={single}>
          Single view
        </button>
      </div>
      <div className="splitTabs" role="tablist" aria-label="Demo side">
        {panes.map((p) => (
          <button
            key={p.side}
            role="tab"
            aria-selected={shown === p.side}
            onClick={() => setShown(p.side)}
          >
            {p.label}
          </button>
        ))}
      </div>
      {panes.map((p) => (
        <section key={p.side} className={shown === p.side ? "shown" : ""}>
          <p className="paneLabel">{p.label}</p>
          {/* key remounts the pane when the reviewer changes */}
          <iframe key={p.id} name={"relay:" + p.id} src="/" title={p.label} />
        </section>
      ))}
      {rules && (
        <Modal name="Test the rules" close={() => setRules(false)}>
          <RuleCheck />
        </Modal>
      )}
    </div>
  );
}
