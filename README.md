[![Proton MCP · Developer docs, Lumo, Drive and Pass](assets/banner.png)](#quick-start)

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="setup.html">Configurator</a> ·
  <a href="#tools">Tools</a> ·
  <a href="#account-integrations">Account integrations</a> ·
  <a href="#run-from-source">Development</a>
</p>

**Proton MCP** lets an AI assistant search Proton’s developer guides, read API references and quote code examples. It runs locally over stdio and fetches pages from [Proton for Developers](https://developer.proton.me/).

The two documentation tools work without a Proton account. Enable Lumo, Drive or Pass individually for up to seven tools. This is an unofficial [Model Context Protocol](https://modelcontextprotocol.io/) server.

## Quick start

Install [Node.js 22.12 or later](https://nodejs.org/) with npm. Your MCP client needs `npx` on its PATH.

**Visual setup** · Download [setup.html](setup.html) using GitHub’s **Download raw file** button and open it locally. Choose a client and services, then copy or download the configuration. The page works offline and uses placeholders or environment variable names for credentials.

**Manual setup** · Choose your client below. Merge the example into your existing settings and restart the client.

npm 12 blocks GitHub archives by default (`EALLOWREMOTE`). The `--allow-remote=root` flag lets this `npx` command fetch the pinned release without changing your npm settings. Older npm versions may warn about the flag but still start the server.

<details open>
<summary><strong>MCP JSON</strong></summary>

For clients that read a top-level `mcpServers` object, add the `proton` entry.

```json
{
  "mcpServers": {
    "proton": {
      "command": "npx",
      "args": ["--allow-remote=root", "-y", "https://github.com/cmdr-chara/proton-mcp/archive/refs/tags/v0.1.0.tar.gz"]
    }
  }
}
```

</details>

<details>
<summary><strong>Lumo Code</strong></summary>

Register the server and check the available tools in your terminal.

```sh
lumo mcp add proton npx --allow-remote=root -y https://github.com/cmdr-chara/proton-mcp/archive/refs/tags/v0.1.0.tar.gz
lumo mcp tools proton
```

For file-based setup, merge the configurator’s Lumo Code output into `~/.lumo/mcp.json`. [Lumo Code guide](https://developer.proton.me/lumo-code/guides/mcp)

</details>

<details>
<summary><strong>Codex</strong></summary>

Add this table to `~/.codex/config.toml`.

```toml
[mcp_servers.proton]
command = "npx"
args = ["--allow-remote=root", "-y", "https://github.com/cmdr-chara/proton-mcp/archive/refs/tags/v0.1.0.tar.gz"]
```

</details>

### First request

> Search the Lumo Code docs for “MCP”. Read the guide and show me how to list a server’s tools. Include the source.

The assistant should find [Connect other tools with MCP](https://developer.proton.me/lumo-code/guides/mcp) and return `lumo mcp tools <name>`.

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

### Test your account connection

Enable one service at a time, restart your MCP client and call the matching tool. Use a test file or vault if you don't want your client to receive real names.

| Service | First call | What to expect |
| --- | --- | --- |
| Lumo | `lumo_models` with `{}` | A list of models, without sending a chat message |
| Drive | `drive_list` with `{"path":"/my-files","limit":1}` | Up to one file or folder's metadata from your Drive |
| Pass | `pass_list_items` with `{"reason":"MCP connection test","limit":1}` | Up to one active item title and its folder from the configured vault |

If the tool isn't listed, check that the variables reach the MCP server process. If Drive or Pass returns an error, check that the CLI is on your client's PATH and that its session works from your terminal. Keep API keys out of chat and version control.

## Run from source

```sh
git clone https://github.com/cmdr-chara/proton-mcp.git
cd proton-mcp
npm ci
npm test
npm start
```

The server waits for MCP messages on stdin. Tests use the MCP SDK with local fixtures and need no Proton account.
