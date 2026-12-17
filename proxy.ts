import { NextRequest, NextResponse } from "next/server";

export const config = { matcher: ["/api/session", "/api/requests"] };

// Keep database round trips close to Supabase when recording a local demo.
// The extraction endpoint always runs on this machine.
export async function proxy(request: NextRequest) {
  const origin = process.env.RELAY_DEMO_ORIGIN;
  if (process.env.NODE_ENV !== "development" || !origin)
    return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const endpoint = new URL(origin);
  endpoint.pathname = pathname;
  endpoint.search = search;
  const headers = new Headers();
  for (const name of [
    "content-type",
    "sec-fetch-site",
    "idempotency-key",
    "x-relay-as",
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const session = request.cookies.get("relay");
  if (session) headers.set("cookie", "relay=" + session.value);

  try {
    const response = await fetch(endpoint, {
      method: request.method,
      headers,
      body: request.body ? await request.arrayBuffer() : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json();
    if (
      response.ok &&
      pathname === "/api/requests" &&
      request.method === "GET" &&
      data.user
    )
      data.ai = !!process.env.RELAY_OLLAMA_MODEL?.trim();
    const result = NextResponse.json(data, {
      status: response.status,
      headers: { "Cache-Control": "private, no-store" },
    });
    for (const cookie of response.headers.getSetCookie()) {
      if (cookie.startsWith("relay="))
        result.headers.append("set-cookie", cookie);
    }
    return result;
  } catch {
    return NextResponse.json(
      { error: "Could not reach the hosted demo. Please retry." },
      { status: 503 },
    );
  }
}
