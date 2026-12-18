[![Proton developer docs for AI agents. Search guides and read code examples in Lumo Code, Codex and other MCP clients.](assets/readme/banner.png)](#quick-start)

<p>
  <a href="#lumo-code"><img src="assets/readme/setup-lumo.png" height="32" alt="Set up Lumo Code"></a>
  <a href="#codex"><img src="assets/readme/setup-codex.png" height="32" alt="Set up Codex"></a>
  <a href="#mcp-json"><img src="assets/readme/setup-json.png" height="32" alt="Set up MCP JSON"></a>
  <a href="#quick-start"><img src="assets/readme/setup-config.png" height="32" alt="Use configurator"></a>
</p>

# Proton MCP

Proton MCP is an unofficial [Model Context Protocol](https://modelcontextprotocol.io/) server that runs locally over stdio. Your assistant can search and read live guides and API references from [Proton for Developers](https://developer.proton.me/) without a Proton account.

Enable [Lumo, Drive or Pass](#account-integrations) individually for up to [seven tools](#tools).

> Search the Lumo Code docs for “MCP”. Read the guide and show me how to list a server’s tools. Include the source.

The assistant should find [Connect other tools with MCP](https://developer.proton.me/lumo-code/guides/mcp) and return `lumo mcp tools <name>`.

## Quick start

Install [Node.js 22.12 or later](https://nodejs.org/) with npm. Your MCP client needs `npx` on its PATH.

**Visual setup** · Download [setup.html](setup.html) using GitHub’s **Download raw file** button and open it locally. Choose a client and services, then copy or download the configuration. The page works offline and uses placeholders or environment variable names for credentials.

**Manual setup** · Choose your client below or [run from source](#run-from-source). Restart the client after updating its settings.

### MCP JSON

For clients that read a top-level `mcpServers` object, add the `proton` entry.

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

### Lumo Code

Register the server and check the available tools in your terminal.

```sh
lumo mcp add proton npx -y https://github.com/cmdr-chara/proton-mcp/archive/refs/tags/v0.1.0.tar.gz
lumo mcp tools proton
```

For file-based setup, merge the configurator’s Lumo Code output into `~/.lumo/mcp.json`. [Lumo Code guide](https://developer.proton.me/lumo-code/guides/mcp)

### Codex

Add this table to `~/.codex/config.toml`.

```toml
[mcp_servers.proton]
command = "npx"
args = ["-y", "https://github.com/cmdr-chara/proton-mcp/archive/refs/tags/v0.1.0.tar.gz"]
```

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

Set the variables on the server process and restart your client. For Lumo Code and Codex, export the variables referenced by the configurator before starting the client. For generic JSON, replace the placeholders using your client’s secret store.

Your MCP client receives the returned data, including file names and Pass titles.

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
