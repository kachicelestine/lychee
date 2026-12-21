import type { NextRequest } from "next/server";
import { z } from "zod";
import { isLanguageCode } from "@/lib/i18n/languages";
import { allow, clientIp } from "@/server/rate-limits";
import { CATALOG_VERSION, dictionary, inCatalog, translateMissing } from "@/server/ui-translations";

const usable = (lang: string) => isLanguageCode(lang) && lang !== "en";

/** GET /api/i18n/fr: every interface string translated so far, English to French. Shared by everyone, so cached. */
export async function GET(_request: NextRequest, { params }: RouteContext<"/api/i18n/[lang]">) {
  const { lang } = await params;
  if (!usable(lang)) return Response.json({ error: "unknown_language" }, { status: 404 });
  return Response.json({ version: CATALOG_VERSION, entries: await dictionary(lang) }, { headers: { "cache-control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400" } });
}

const Body = z.object({ texts: z.array(z.string().max(400)).min(1).max(200) });

/**
 * POST /api/i18n/fr { texts }: translations for strings on screen that the dictionary
 * lacks, translated now. Only the app's own strings; anything else comes back as unknown.
 */
export async function POST(request: NextRequest, { params }: RouteContext<"/api/i18n/[lang]">) {
  const { lang } = await params;
  if (!usable(lang)) return Response.json({ error: "unknown_language" }, { status: 404 });
  if (!(await allow("i18n", await clientIp()))) return Response.json({ error: "rate_limited" }, { status: 429, headers: { "retry-after": "60" } });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_input" }, { status: 400 });
  const known = parsed.data.texts.filter(inCatalog);
  return Response.json({ entries: await translateMissing(lang, known), unknown: parsed.data.texts.filter((t) => !inCatalog(t)) }, { headers: { "cache-control": "no-store" } });
}
