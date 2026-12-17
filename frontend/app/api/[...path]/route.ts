import { NextRequest, NextResponse } from "next/server";
const api = process.env.CINEMA_API || "http://127.0.0.1:8080/api";
const uuid = "[0-9a-fA-F-]{36}";
const paths: Record<string, RegExp> = {
  GET: new RegExp(
    "^(cinemas|showtimes|showtimes/" +
      uuid +
      "/(seats|events)|bookings/" +
      uuid +
      ")$",
  ),
  POST: new RegExp(
    "^(guest-sessions|bookings|bookings/" + uuid + "/(cancel|confirm))$",
  ),
  PUT: new RegExp("^bookings/" + uuid + "/seats$"),
};
async function handler(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const path = (await ctx.params).path.join("/");
  const method = req.method;
  if (!paths[method]?.test(path)) return new Response(null, { status: 404 });
  if (
    method !== "GET" &&
    req.headers.get("origin") !==
      req.nextUrl.protocol + "//" + req.headers.get("host")
  )
    return new Response(null, { status: 403 });
  const token = req.cookies.get("cv-guest")?.value;
  const headers = new Headers();
  if (path === "guest-sessions" && token)
    return new Response(null, { status: 204 });
  if (path.startsWith("bookings")) {
    if (!token) return new Response(null, { status: 401 });
    headers.set("Authorization", "Bearer " + token);
    if (method !== "GET") {
      headers.set("Content-Type", "application/json");
      headers.set("Idempotency-Key", req.headers.get("Idempotency-Key") || "");
    }
  }
  const stream = path.endsWith("/events");
  try {
    const upstream = await fetch(
      api + "/" + path + (path === "showtimes" ? req.nextUrl.search : ""),
      {
        method,
        headers,
        body:
          method === "GET" || path === "guest-sessions"
            ? undefined
            : await req.text(),
        cache: "no-store",
        signal: stream ? req.signal : AbortSignal.timeout(12000),
      },
    );
    if (path === "guest-sessions" && upstream.ok) {
      const result = new NextResponse(null, { status: 204 });
      result.cookies.set("cv-guest", (await upstream.json()).token, {
        httpOnly: true,
        sameSite: "strict",
        secure: req.nextUrl.protocol === "https:",
        path: "/api",
        maxAge: 60 * 60 * 24 * 30,
      });
      return result;
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("Content-Type") || "application/json",
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch {
    return Response.json({ detail: "OFFLINE" }, { status: 502 });
  }
}
export { handler as GET, handler as POST, handler as PUT };
