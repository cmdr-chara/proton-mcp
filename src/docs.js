import { parse } from "node-html-parser";
import { z } from "zod";
import { register, ToolError } from "./tools.js";

const origin = "https://developer.proton.me";
const products = ["lumo-api", "lumo-code", "drive-cli", "drive-sdk", "pass-cli"];
const pagePath = new RegExp(`^/(${products.join("|")})/(guides|reference)/[a-z0-9-]+$`);
const pageSize = 12000;

async function getArticle(path, signal) {
  const response = await fetch(origin + path, {
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  if (!response.ok) throw new ToolError(`Proton documentation returned HTTP ${response.status}.`);
  const doc = parse(await response.text(), { blockTextElements: { script: true, style: true } });
  const article = doc.querySelector("article");
  if (!article) throw new ToolError("Could not locate the Proton documentation article.");
  return article;
}

async function index(product, section, signal) {
  const path = `/${product}/${section}`;
  const article = await getArticle(path, signal);
  const entries = [];
  for (const link of article.querySelectorAll("a[href]")) {
    const href = link.getAttribute("href");
    if (!href.startsWith(path + "/") || !pagePath.test(href)) continue;
    entries.push({
      path: href,
      title: link.querySelector("strong")?.text ?? link.text,
      summary: link.querySelector("span")?.text ?? "",
    });
  }
  if (!entries.length) throw new ToolError(`Could not read the index at ${origin}${path}.`);
  return entries;
}

async function search({ product, query }, signal) {
  const entries = await Promise.all([
    index(product, "guides", signal),
    index(product, "reference", signal),
  ]);
  const terms = query.toLowerCase().split(/\s+/);
  const pages = entries.flat().filter(({ path, title, summary }) => {
    const text = `${path} ${title} ${summary}`.toLowerCase();
    return terms.every((term) => text.includes(term));
  });
  return { pages };
}

async function read({ path, offset }, signal) {
  const article = await getArticle(path, signal);
  for (const el of article.querySelectorAll("nav, script, style, .kind, .copy-btn")) el.remove();
  for (const el of article.querySelectorAll("td, th, button, .step")) {
    el.insertAdjacentHTML("afterend", " | ");
  }
  for (const el of article.querySelectorAll("h1, h2, h3, h4, p, li, tr, pre, br, .code-head")) {
    el.insertAdjacentHTML("afterend", "\n");
  }
  const text = article.text.trim().replace(/\n{3,}/g, "\n\n");
  const end = offset + pageSize;
  return { url: origin + path, text: text.slice(offset, end), nextOffset: end < text.length ? end : null };
}

export function registerDocs(server) {
  register(server, "proton_docs_search",
    "Search titles and summaries in one Proton product's guides and reference. Omit query to list all pages.",
    { product: z.enum(products), query: z.string().trim().max(200).default("") }, search);

  register(server, "proton_docs_read",
    "Read a public developer.proton.me article using a path from proton_docs_search. Pass nextOffset to continue.",
    { path: z.string().max(200).regex(pagePath), offset: z.int().nonnegative().default(0) }, read);
}
