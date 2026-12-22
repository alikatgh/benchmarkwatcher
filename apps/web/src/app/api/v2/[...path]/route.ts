import { NextRequest, NextResponse } from "next/server";

const API_ORIGIN = process.env.API_V2_INTERNAL_URL || "http://127.0.0.1:8002";

async function proxy(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  const search = req.nextUrl.search || "";
  const targetUrl = `${API_ORIGIN}/api/v2/${path.join("/")}${search}`;

  const headers = new Headers();
  const forwardHeaders = ["content-type", "cookie", "x-csrf-token", "x-internal-key", "accept"];
  for (const name of forwardHeaders) {
    const val = req.headers.get(name);
    if (val) headers.set(name, val);
  }

  const init: RequestInit = {
    method: req.method,
    headers,
    cache: "no-store",
  };

  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.arrayBuffer();
  }

  const upstream = await fetch(targetUrl, init);
  const resHeaders = new Headers();
  const copyHeaders = [
    "content-type",
    "content-disposition",
    "cache-control",
    "x-robots-tag",
    "vary",
  ];
  for (const name of copyHeaders) {
    const val = upstream.headers.get(name);
    if (val) resHeaders.set(name, val);
  }

  // Forward all Set-Cookie headers cleanly for HttpOnly session + CSRF cookies
  const getSetCookie = (upstream.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof getSetCookie === "function") {
    for (const cookie of getSetCookie.call(upstream.headers)) {
      resHeaders.append("set-cookie", cookie);
    }
  } else {
    const singleCookie = upstream.headers.get("set-cookie");
    if (singleCookie) resHeaders.append("set-cookie", singleCookie);
  }

  const body = await upstream.arrayBuffer();
  return new NextResponse(body, {
    status: upstream.status,
    headers: resHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
export const PATCH = proxy;
