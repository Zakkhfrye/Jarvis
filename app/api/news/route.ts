import { NextResponse } from "next/server";
import { DOMParser } from "@xmldom/xmldom";

export const dynamic = "force-dynamic";
export const maxDuration = 20;
const feeds = [
  { source: "BBC News", category: "U.S. & Canada", url: "https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml", hosts: ["bbc.com","bbc.co.uk"] },
  { source: "BBC News", category: "World", url: "https://feeds.bbci.co.uk/news/world/rss.xml", hosts: ["bbc.com","bbc.co.uk"] },
  { source: "NPR", category: "Top stories", url: "https://feeds.npr.org/1001/rss.xml", hosts: ["npr.org"] },
  { source: "BBC News", category: "Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml", hosts: ["bbc.com","bbc.co.uk"] },
  { source: "BBC News", category: "Technology", url: "https://feeds.bbci.co.uk/news/technology/rss.xml", hosts: ["bbc.com","bbc.co.uk"] },
  { source: "Railway Age", category: "Railroads", url: "https://www.railwayage.com/feed/", hosts: ["railwayage.com"] },
  { source: "NPR", category: "U.S. Politics", url: "https://feeds.npr.org/1014/rss.xml", hosts: ["npr.org"] },
  { source: "Seattle Times", category: "Washington", url: "https://www.seattletimes.com/seattle-news/feed/", hosts: ["seattletimes.com"] },
  { source: "ESPN", category: "Sports", url: "https://www.espn.com/espn/rss/news", hosts: ["espn.com"] },
] as const;
type Article = { title: string; url: string; publishedAt: string; source: string; category: string };
async function readFeed(feed: typeof feeds[number]): Promise<Article[]> {
  const response = await fetch(feed.url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(8000), redirect: "error" });
  if (!response.ok || !response.body) throw new Error("Feed unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, xml = "";
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1_500_000) { await reader.cancel(); throw new Error("Feed too large"); }
      xml += decoder.decode(value, {stream:true});
    }
    xml += decoder.decode();
  } finally { reader.releaseLock(); }
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("Unsupported XML");
  const doc = new DOMParser({ onError: () => { throw new Error("Invalid RSS XML"); } }).parseFromString(xml,"application/xml");
  if (doc.documentElement?.localName !== "rss") throw new Error("Invalid RSS");
  const articles: Article[] = [];
  const now = Date.now();
  for (const item of Array.from(doc.getElementsByTagName("item")).slice(0,80)) {
    const field = (name:string) => item.getElementsByTagName(name).item(0)?.textContent?.trim() ?? "";
    const title = field("title").replace(/\s+/g," ").slice(0,300);
    const date = Date.parse(field("pubDate"));
    let url: URL;
    try { url = new URL(field("link")); } catch { continue; }
    if (!title || !Number.isFinite(date) || date > now + 300_000 || date < now - (feed.category === "Railroads" ? 168 : 72)*3600_000 || url.protocol !== "https:" || url.username || url.password || !feed.hosts.some(host => url.hostname === host || url.hostname.endsWith("." + host))) continue;
    articles.push({ title, url:url.href, publishedAt:new Date(date).toISOString(), source:feed.source, category:feed.category });
  }
  return articles.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).slice(0,6);
}
export async function GET() {
  const results = await Promise.allSettled(feeds.map(readFeed));
  const sources = results.map((result,index)=>({source:feeds[index].source,category:feeds[index].category,status:result.status==="fulfilled"?"ready":"unavailable"}));
  const seen = new Set<string>();
  const articles = results.flatMap(result=>result.status==="fulfilled"?result.value:[]).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).filter(article=>{
    const key=article.category + "|" + article.url.split(/[?#]/)[0];
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
  const success = sources.some(source=>source.status==="ready");
  return NextResponse.json({articles,sources,checkedAt:new Date().toISOString()}, {status:success?200:503,headers:{"Cache-Control":success?"public, s-maxage=300":"no-store"}});
}
