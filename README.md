# proton-mcp

Unofficial local [MCP](https://modelcontextprotocol.io/) server for [Proton for Developers](https://developer.proton.me/). It speaks stdio and starts with two public documentation tools. Account integrations are opt-in.

## Quick start

Use Node.js 22.12 or newer with npm. Add this server to your MCP client and restart the client.

```json
{
  "mcpServers": {
    "proton": {
      "command": "npx",
      "args": ["-y", "https://github.com/cmdr-chara/proton-mcp/archive/refs/tags/v0.1.0.tar.gz"]
    }
  }
}
```

In Lumo Code you can register the same command from a terminal.

```sh
lumo mcp add proton npx -y https://github.com/cmdr-chara/proton-mcp/archive/refs/tags/v0.1.0.tar.gz
```

Try asking “Find the Drive SDK upload guide and show me the example from Proton.”

## Tools

| Tool | Input | Result |
| --- | --- | --- |
| `proton_docs_search` | `product`, optional `query` | Live guide and reference titles, summaries and paths |
| `proton_docs_read` | `path` from search, optional `offset` | Article text, code samples, source URL and next offset |
| `lumo_models` | None | Available models and context limits |
| `lumo_chat` | `messages`, optional `model`, `reasoning_effort`, `max_tokens` | Text reply and usage when available |
| `drive_list` | Remote folder `path` (default `/my-files`) | File and folder metadata |
| `drive_info` | Remote item `path` | Metadata for one item |
| `pass_list_items` | `reason` for the audit log | Active item titles and folder names in one configured vault |

Documentation products are `lumo-api`, `lumo-code`, `pass-cli`, `drive-cli` and `drive-sdk`. Search matches all query terms locally against the index. Pass `nextOffset` back as `offset` to continue reading an article or listing.

Both CLI listings accept `query`, `offset` and `limit` (1–100, default 50). Filtering and pagination happen locally after each CLI call. The server accepts up to 8 MiB of CLI output per call.

## Account integrations

Set the following environment variables on the MCP server process for the integrations you want, then restart it. Your MCP client receives the returned data, including file names and Pass titles.

- **Lumo** · Supply `LUMO_API_KEY` through your client's secret store. Chat sends the supplied messages to Lumo and consumes API credits. The defaults are `lumo-lite` and 2,048 output tokens. [API setup](https://developer.proton.me/lumo-api/guides/get-started)
- **Drive** · Install `proton-drive` on the client's PATH, run `proton-drive auth login` in your terminal and set `PROTON_MCP_DRIVE=1`. The tools can read metadata across the signed-in account. [Drive CLI setup](https://developer.proton.me/drive-cli/guides/get-started)
- **Pass** · Install `pass-cli`, sign in separately and run `pass-cli vault list`. Set `PROTON_MCP_PASS_SHARE_ID` to the chosen vault's share ID. For scoped access, use a viewer agent and pass the same `PROTON_PASS_SESSION_DIR` to the server. Each call supplies `PROTON_PASS_AGENT_REASON` to the CLI. [Pass agent setup](https://developer.proton.me/pass-cli/guides/ai-agents)

## Run from source

```sh
git clone https://github.com/cmdr-chara/proton-mcp.git
cd proton-mcp
npm ci
npm test
npm start
```

The server waits for MCP messages on stdin. Tests use the MCP SDK with local fixtures and need no Proton account.
