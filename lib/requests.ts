import { z } from "zod";
import { database, Query } from "./store";
import { extractionModel } from "./extract";
import {
  draft,
  edit,
  change,
  transition,
  User,
  Problem,
  Activity,
  Item,
  statuses,
} from "./workflow";
const visible = `(r."createdBy"=$1 or ($2='Reviewer' and r.status!='Draft'))`;
const projection = `r.*,p.name,(select count(*)::int from relay_events e where request=r.id and action='Endorsed') as votes,exists(select 1 from relay_events where request=r.id and actor=$1 and action='Endorsed') as voted,(select name from relay_files where request=r.id) as file`;
const source =
  ' from relay_requests r join relay_profiles p on p.id=r."createdBy" where ' +
  visible;
const events =
  `select e.id,e.request,e.action,e.at,p.name,c.body,r.title from relay_events e join relay_profiles p on p.id=e.actor join relay_requests r on r.id=e.request left join relay_comments c on c.event=e.id where ` +
  visible;
const params = z.object({
  id: z.coerce.number().int().positive().max(2147483647).optional(),
  q: z.string().max(180).default(""),
  status: z
    .string()
    .transform((x) => (x ? z.array(z.enum(statuses)).parse(x.split(",")) : []))
    .default([]),
  page: z.coerce.number().int().min(0).max(100000).default(0),
  size: z.coerce.number().int().min(1).max(50).default(8),
  sort: z.enum(["updated", "title", "submitted", "created"]).default("updated"),
  asc: z.enum(["true", "false"]).default("false"),
  since: z.iso.date().or(z.literal("")).default(""),
  priority: z.enum(["High", "Low", "Normal", ""]).default(""),
});
export async function list(user: User, search: URLSearchParams) {
  const { id, q, status, page, size, sort, asc, since, priority } =
    params.parse(Object.fromEntries(search));
  return scoped(user, async (query) => {
    const args = [user.id, user.role];
    if (id) {
      const [item] = await query(
        "select " + projection + source + " and r.id=$3",
        [...args, String(id)],
      );
      if (!item) throw new Problem(404, "Request not found.");
      return {
        item,
        activity: await query<Activity>(
          events + " and r.id=$3 order by e.id desc",
          [...args, String(id)],
        ),
      };
    }
    const where =
      source +
      ` and strpos(lower(r.title||' REQ-'||r.id||' '||r.description||' '||p.name),lower($3))>0 and ($4='' or r.status=any(string_to_array($4,','))) and ($5='' or r.updated>=NULLIF($5,'')::date) and ($6='' or coalesce(details->>'priority','Normal')=$6)`;
    const bind = [...args, q, status.join(","), since, priority];
    const items = await query(
      "select " +
        projection +
        where +
        " order by r." +
        sort +
        (asc === "true" ? " asc" : " desc") +
        " nulls last,r.id desc limit $7 offset $8",
      [...bind, String(size), String(page * size)],
    );
    const [{ total }] = await query<{ total: number }>(
      "select count(*)::int total" + where,
      bind,
    );
    const counts = await query<{ status: string; n: number }>(
      "select status,count(*)::int n" + source + " group by status",
      args,
    );
    const [metrics] = await query(
      `select min(submitted) filter(where status='Submitted') as oldest,round(avg(extract(epoch from reviewed-submitted)/3600),1)::text as hours,count(*) filter(where status='Submitted' and nullif(details->>'due','')::date<=current_date+2)::int as urgent` +
        source,
      args,
    );
    const alerts = await query<Activity>(
      events +
        " and e.actor!=$1 and e.action not in ('Created','Edited','Attached') order by e.id desc limit 20",
      args,
    );
    return {
      user,
      items,
      total,
      metrics,
      alerts,
      counts: Object.fromEntries(counts.map((c) => [c.status, c.n])),
      ai: !!extractionModel(),
    };
  });
}
export async function event(
  q: Query,
  item: Item,
  user: User,
  action: string,
  comment?: string,
) {
  const [row] = await q<{ id: number }>(
    "insert into relay_events(request,actor,action,snapshot) values($1,$2,$3,$4::text::jsonb) returning id",
    [
      String(item.id),
      user.id,
      action,
      JSON.stringify({
        status: item.status,
        title: item.title,
        description: item.description,
        details: item.details,
        version: item.version,
      }),
    ],
  );
  if (comment)
    await q("insert into relay_comments values($1,$2)", [
      String(row.id),
      comment,
    ]);
}
export async function owned(
  q: Query,
  user: User,
  id: number,
  version?: number,
) {
  const [item] = await q(
    "select " + projection + source + " and r.id=$3 for update of r",
    [user.id, user.role, String(id)],
  );
  if (!item) throw new Problem(404, "Request not found.");
  if (version !== undefined && item.version !== version)
    throw new Problem(409, "Request changed. Reload the latest version.");
  return item;
}
export function creator(u: User) {
  if (u.role !== "Creator")
    throw new Problem(403, "Only creators can create or edit requests.");
}
export async function create(
  u: User,
  input: unknown,
  key: string,
  submit = false,
) {
  creator(u);
  const { title, description, ...details } = draft.parse(input);
  const nonce = z.uuid().parse(key);
  return scoped(u, async (q) => {
    const [item] = await q(
      `insert into relay_requests(title,description,details,"createdBy",nonce,stages) values($1,$2,$3::text::jsonb,$4,$5,$6) on conflict do nothing returning *`,
      [
        title,
        description,
        JSON.stringify(details),
        u.id,
        nonce,
        process.env.APPROVAL_STAGES === "2" ? "2" : "1",
      ],
    );
    if (!item)
      return (
        await q(
          'select * from relay_requests where "createdBy"=$1 and nonce=$2',
          [u.id, nonce],
        )
      )[0];
    await event(q, item, u, "Created");
    return submit ? transitionItem(q, u, item, "submit") : item;
  });
}
export async function update(u: User, input: unknown, submit = false) {
  creator(u);
  const {
    id,
    version,
    draft: { title, description, ...details },
  } = edit.parse(input);
  return scoped(u, async (q) => {
    const old = await owned(q, u, id, version);
    if (old.status !== "Draft")
      throw new Problem(409, "Only drafts can be edited.");
    const [item] = await q(
      "update relay_requests set title=$1,description=$2,details=$3::text::jsonb,updated=now(),version=version+1 where id=$4 returning *",
      [title, description, JSON.stringify(details), String(id)],
    );
    await event(q, item, u, "Edited");
    return submit ? transitionItem(q, u, item, "submit") : item;
  });
}
export async function act(u: User, input: unknown) {
  const { id, version, action, comment } = change.parse(input);
  return scoped(u, async (q) => {
    const old = await owned(q, u, id, version);
    if (action === "comment") {
      if (old.status === "Draft")
        throw new Problem(409, "Submit before commenting.");
      await event(q, old, u, "Commented", comment);
      return old;
    }
    return transitionItem(q, u, old, action, comment);
  });
}
async function transitionItem(
  q: Query,
  u: User,
  old: Item,
  action: "submit" | "cancel" | "approve" | "reject",
  comment?: string,
) {
  const id = old.id;
  let status = transition(u.role, old, action, u.id);
  if (old.voted && ["approve", "reject"].includes(action))
    throw new Problem(409, "A different reviewer must complete this review.");
  const staged = action === "approve" && old.stages > old.votes + 1;
  if (staged) status = "Submitted";
  const [item] = await q(
    `update relay_requests set status=$1,updated=now(),version=version+1,submitted=case when $2='submit' then now() else submitted end,reviewed=case when $1 in ('Approved','Rejected') then now() else reviewed end where id=$3 returning *`,
    [status, action, String(id)],
  );
  await event(q, item, u, staged ? "Endorsed" : status, comment);
  return item;
}
export async function scoped<T>(user: User, fn: (q: Query) => Promise<T>) {
  return (await database()).tx(async (q) => {
    await q("set local role relay_member");
    await q("select set_config('relay.person',$1,true)", [user.id]);
    return fn(q);
  });
}
