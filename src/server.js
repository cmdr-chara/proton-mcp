import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerDocs } from "./docs.js";
import { registerLumo } from "./lumo.js";
import { registerDrive, registerPass } from "./cli.js";

export function createServer() {
  const server = new McpServer({ name: "proton-mcp", version: "0.1.0" });
  registerDocs(server);
  const apiKey = process.env.LUMO_API_KEY?.trim();
  const shareId = process.env.PROTON_MCP_PASS_SHARE_ID?.trim();
  if (apiKey) registerLumo(server, apiKey);
  if (process.env.PROTON_MCP_DRIVE === "1") registerDrive(server);
  if (shareId) registerPass(server, shareId);
  return server;
}
