import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../src/server.js";

async function connect(t, transport) {
  const client = new Client({ name: "test", version: "1" });
  t.after(() => client.close());
  await client.connect(transport);
  return client;
}

function stdio(t, env = {}) {
  return connect(t, new StdioClientTransport({
    command: process.execPath, args: ["src/index.js"], env,
  }));
}

test("stdio exposes only documentation by default and rejects external locations", async (t) => {
  const client = await stdio(t);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name), ["proton_docs_search", "proton_docs_read"]);
  for (const path of ["https://example.org", "//example.org", "/drive-cli/guides/../private"]) {
    const result = await client.callTool({ name: "proton_docs_read", arguments: { path } });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /validation/i);
  }
});

test("documentation keeps code and Lumo authentication stays on the API origin", async (t) => {
  const original = process.env.LUMO_API_KEY;
  process.env.LUMO_API_KEY = "test-only";
  const server = createServer();
  if (original === undefined) delete process.env.LUMO_API_KEY;
  else process.env.LUMO_API_KEY = original;

  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = await connect(t, clientSide);
  const requests = t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.includes("developer.proton.me")) {
      return new Response('<article><pre><code><span>foo &lt; bar</span></code></pre></article>');
    }
    if (url.endsWith("/models")) {
      return Response.json({ data: [{ id: "lite" }, { id: "old", archived: true }] });
    }
    if (JSON.parse(init.body).model === "bad") return new Response("private details", { status: 401 });
    return Response.json({ choices: [{ message: { content: "Hello" } }] });
  });

  const path = "/drive-cli/reference/filesystem-info";
  const doc = await client.callTool({ name: "proton_docs_read", arguments: { path } });
  assert.equal(doc.structuredContent.text, "foo < bar");
  assert.equal(requests.mock.calls[0].arguments[1].headers, undefined);

  const models = await client.callTool({ name: "lumo_models", arguments: {} });
  assert.deepEqual(models.structuredContent.models, [{ id: "lite" }]);
  const messages = [{ role: "user", content: "Hi" }];
  const reply = await client.callTool({ name: "lumo_chat", arguments: { messages } });
  assert.equal(reply.structuredContent.text, "Hello");
  const [url, options] = requests.mock.calls[2].arguments;
  assert.equal(url, "https://lumo-api.proton.me/v1/chat/completions");
  assert.equal(options.headers.Authorization, "Bearer test-only");
  assert.equal(options.redirect, "error");
  assert.deepEqual(JSON.parse(options.body), { model: "lumo-lite", messages, max_tokens: 2048 });

  const failure = await client.callTool({ name: "lumo_chat", arguments: { messages, model: "bad" } });
  assert.equal(failure.isError, true);
  assert.match(failure.content[0].text, /401/);
  assert.doesNotMatch(JSON.stringify(failure), /private details|test-only/);
});

test("CLI tools enforce the vault, pass literal paths and return selected metadata only",
  { skip: process.platform === "win32" }, async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "proton-mcp-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const stub = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (process.env.LUMO_API_KEY) process.exit(1);
if (args[0] === "item") {
  if (args.join(" ") !== "item list --share-id scoped --filter-state active --output json" ||
      process.env.PROTON_PASS_AGENT_REASON !== "Inventory") process.exit(1);
  console.log(JSON.stringify({
    items: [{ title: "Account", folder_id: "1", extra: "private" }],
    folders: [{ folder_id: "1", folder_name: "Work", extra: "private" }]
  }));
} else if (args[0] === "filesystem" && args[2] === "/my-files/Team & Reports" && args[3] === "--json") {
  const file = { uid: "f", type: "file", name: { ok: true, value: "Report" }, extra: "private" };
  console.log(JSON.stringify(args[1] === "list" ? [file, file] : file));
} else {
  console.error("private");
  process.exit(1);
}`;
    for (const name of ["pass-cli", "proton-drive"]) {
      await writeFile(join(dir, name), stub, { mode: 0o755 });
    }
    const client = await stdio(t, {
      PATH: dir + delimiter + process.env.PATH, PROTON_MCP_PASS_SHARE_ID: "scoped",
      PROTON_MCP_DRIVE: "1", LUMO_API_KEY: "test-only",
    });
    const pass = await client.callTool({
      name: "pass_list_items", arguments: { reason: "Inventory", query: "account" },
    });
    assert.deepEqual(pass.structuredContent.items, [{ title: "Account", folder: "Work" }]);
    const path = "/my-files/Team & Reports";
    const list = await client.callTool({ name: "drive_list", arguments: { path, limit: 1 } });
    assert.equal(list.structuredContent.nextOffset, 1);
    const info = await client.callTool({ name: "drive_info", arguments: { path } });
    assert.deepEqual(info.structuredContent.item, { uid: "f", type: "file", name: "Report" });
    const error = await client.callTool({ name: "drive_info", arguments: { path: "/missing" } });
    assert.equal(error.isError, true);
    assert.doesNotMatch(JSON.stringify([list, info, pass, error]), /private|test-only/);
  });
