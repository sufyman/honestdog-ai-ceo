/**
 * Lightweight website analyzer — fetch the homepage (+ robots/sitemap probe) and
 * extract positioning signals with plain regex (no heavy DOM dep). The AI does the
 * "understand the company" synthesis from this summary downstream.
 */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

async function get(url, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: ctrl.signal, redirect: "follow" });
    return res.ok ? await res.text() : "";
  } catch {
    return "";
  } finally {
    clearTimeout(t);
  }
}

function meta(html, re) {
  return html.match(re)?.[1]?.trim() ?? "";
}

function all(html, re, limit = 8) {
  const out = [];
  let m;
  while ((m = re.exec(html)) && out.length < limit) {
    const t = m[1]
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (t) out.push(t);
  }
  return out;
}

function textExcerpt(html, max = 2500) {
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return body.slice(0, max);
}

/** Analyze a website into a positioning summary. */
export async function analyzeWebsite(rawUrl) {
  let url = rawUrl.trim();
  if (!/^https?:\/\//.test(url)) url = `https://${url}`;
  const origin = (() => {
    try {
      return new URL(url).origin;
    } catch {
      return url;
    }
  })();

  const html = await get(url);
  if (!html) return { url, reachable: false };

  const [robots, sitemap] = await Promise.all([
    get(`${origin}/robots.txt`, 6000),
    get(`${origin}/sitemap.xml`, 6000),
  ]);

  return {
    url,
    reachable: true,
    title: meta(html, /<title[^>]*>([\s\S]*?)<\/title>/i),
    description: meta(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i),
    ogTitle: meta(html, /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i),
    ogDescription: meta(html, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i),
    h1: all(html, /<h1[^>]*>([\s\S]*?)<\/h1>/gi, 5),
    h2: all(html, /<h2[^>]*>([\s\S]*?)<\/h2>/gi, 8),
    hasRobots: robots.length > 0,
    hasSitemap: sitemap.includes("<urlset") || sitemap.includes("<sitemapindex"),
    hasStructuredData: /application\/ld\+json/i.test(html),
    textExcerpt: textExcerpt(html),
  };
}
