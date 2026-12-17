import { z } from "zod";
export const categories = [
  "General",
  "Software",
  "Equipment",
  "Travel",
  "Events",
  "Marketing",
  "Training",
] as const;
export const fields = z.strictObject({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(4000),
  category: z.enum(categories),
  priority: z.enum(["Low", "Normal", "High"]),
  due: z.union([z.iso.date(), z.literal("")]),
  amount: z.string().trim().max(48),
  department: z.string().trim().max(80),
  quantity: z.string().trim().max(48),
  justification: z.string().trim().max(600),
});
export const draft = fields.partial({
  category: true,
  priority: true,
  due: true,
  amount: true,
  department: true,
  quantity: true,
  justification: true,
});
export const start = {
  title: "",
  description: "",
  category: "General",
  priority: "Normal",
  due: "",
  amount: "",
  department: "",
  quantity: "",
  justification: "",
} satisfies z.infer<typeof fields>;
export type Form = z.infer<typeof fields>;
export type Role = "Creator" | "Reviewer";
export type User = { id: string; name: string; role: Role };
export const statuses = [
  "Draft",
  "Submitted",
  "Approved",
  "Rejected",
  "Cancelled",
] as const;
export type Status = (typeof statuses)[number];
const key = z.number().int().min(1).max(2147483647);
export const change = z
  .strictObject({
    id: key,
    version: key.optional(),
    action: z.enum(["submit", "approve", "reject", "cancel", "comment"]),
    comment: z.string().trim().max(2000).optional(),
  })
  .refine((x) => !["reject", "comment"].includes(x.action) || !!x.comment, {
    message: "Please include a reason or comment.",
    path: ["comment"],
  });
export const edit = z.strictObject({ id: key, version: key, draft });
type Base = {
  id: number;
  status: Status;
  createdBy: string;
  updated: string;
  title: string;
  description: string;
};
export type Item = Base & {
  version: number;
  created: string;
  submitted: string | null;
  reviewed: string | null;
  details: Partial<Form>;
  name: string;
  stages: number;
  votes: number;
  voted: boolean;
  file?: string;
};
export type Activity = {
  id: number;
  action: string;
  name: string;
  body?: string;
  at: string;
  request: number;
  title: string;
};
const names: Record<string, string> = {
  title: "Title",
  description: "Description",
  category: "Category",
  priority: "Priority",
  due: "Needed by",
  amount: "Amount",
  department: "Department",
  quantity: "Quantity",
  justification: "Justification",
  comment: "Comment",
  notes: "Notes",
  q: "Search",
  email: "Email",
  password: "Password",
};
/** Turns a Zod issue into a sentence a person can act on. */
export function explain(issue: z.core.$ZodIssue) {
  const key = String(issue.path.at(-1) ?? ""),
    field = names[key] || "This value";
  switch (issue.code) {
    case "too_small":
      return issue.origin === "string"
        ? issue.minimum === 1
          ? field + " is required."
          : `${field} must be at least ${issue.minimum} characters.`
        : field + " is too small.";
    case "too_big":
      return issue.origin === "string"
        ? `${field} must be ${issue.maximum} characters or fewer.`
        : field + " is too large.";
    case "invalid_union":
    case "invalid_format":
      return key === "due"
        ? "Needed by must be a valid date."
        : field + " has an invalid format.";
    case "invalid_value":
      return field + " must be one of: " + issue.values.join(", ") + ".";
    case "unrecognized_keys":
      return "Unexpected field: " + issue.keys.join(", ") + ".";
    case "invalid_type":
      // Zod reports an absent key as "received undefined".
      return issue.message.endsWith("received undefined")
        ? field + " is required."
        : field + " has the wrong type.";
    case "custom":
      return issue.message;
    default:
      return field + " is missing or invalid.";
  }
}
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function transition(
  role: Role,
  item: Base,
  action: "submit" | "approve" | "reject" | "cancel",
  userId: string = role,
): Status {
  const review = action === "approve" || action === "reject";
  if (
    role !== (review ? "Reviewer" : "Creator") ||
    (!review && item.createdBy !== userId)
  )
    throw new Problem(403, "This account cannot perform that action.");
  if (
    !(review
      ? item.status === "Submitted"
      : item.status === "Draft" ||
        (action === "cancel" && item.status === "Submitted"))
  )
    throw new Problem(
      409,
      "Cannot " + action + " a request that is " + item.status.toLowerCase() + ".",
    );
  return (
    {
      approve: "Approved",
      reject: "Rejected",
      submit: "Submitted",
      cancel: "Cancelled",
    } as const
  )[action];
}
