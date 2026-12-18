import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { register, ToolError } from "./tools.js";

const execute = promisify(execFile);
const systemKeys = [
  "PATH", "HOME", "USER", "LANG", "TMPDIR", "USERPROFILE", "SystemRoot", "APPDATA",
  "LOCALAPPDATA", "TEMP", "TMP", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME",
  "XDG_DATA_HOME", "XDG_RUNTIME_DIR", "DBUS_SESSION_BUS_ADDRESS",
];

async function cli(command, args, signal, reason) {
  const keys = command === "proton-drive"
    ? ["PROTON_DRIVE_CACHE_DIR", "PROTON_DRIVE_CREDENTIALS_STORE", "PROTON_DRIVE_LOG_LEVEL"]
    : ["PROTON_PASS_SESSION_DIR", "PROTON_PASS_KEY_PROVIDER", "PROTON_PASS_LINUX_KEYRING",
       "PROTON_PASS_ENCRYPTION_KEY", "PROTON_PASS_DISABLE_TELEMETRY", "PROTON_PASS_NO_UPDATE_CHECK"];
  const env = {};
  for (const key of [...systemKeys, ...keys]) {
    if (process.env[key] !== undefined) env[key] = process.env[key];
  }
  if (reason) env.PROTON_PASS_AGENT_REASON = reason;

  try {
    const result = execute(command, args, {
      env, signal, timeout: 45000, maxBuffer: 8 * 1024 * 1024, windowsHide: true,
    });
    result.child.stdin?.end();
    const { stdout } = await result;
    return JSON.parse(stdout);
  } catch (error) {
    if (error.code === "ENOENT") throw new ToolError(`Install ${command} and add it to PATH.`);
    if (error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
      throw new ToolError(`${command} output exceeds 8 MiB.`);
    }
    if (error.killed) throw new ToolError(`${command} timed out.`);
    throw new ToolError(`${command} failed. Check the CLI session, permissions and requested location.`);
  }
}

const pagination = {
  offset: z.int().nonnegative().default(0),
  limit: z.int().min(1).max(100).default(50),
  query: z.string().trim().max(200).default(""),
};

function paginate(items, { offset, limit }) {
  const end = offset + limit;
  return { items: items.slice(offset, end), total: items.length, nextOffset: end < items.length ? end : null };
}

const drivePath = z.string().max(4096).regex(/^\/[^\x00-\x1f]*$/);
const driveItem = z.object({
  uid: z.string(),
  name: z.union([
    z.string(),
    z.object({ ok: z.literal(true), value: z.string() }).transform((name) => name.value),
    z.object({ ok: z.literal(false) }).transform(() => null),
  ]),
  type: z.string(),
  mediaType: z.string().nullish(),
  creationTime: z.string().nullish(),
  isShared: z.boolean().optional(),
  isSharedByUrl: z.boolean().optional(),
  totalStorageSize: z.number().nullish(),
  activeRevision: z.object({
    claimedSize: z.number().nullish(),
    claimedModificationTime: z.string().nullish(),
  }).nullish(),
});

export function registerDrive(server) {
  register(server, "drive_list",
    "List metadata in a Proton Drive folder. Query filters names in that folder, case-insensitively.",
    { path: drivePath.default("/my-files"), ...pagination }, async (args, signal) => {
      const data = await cli("proton-drive", ["filesystem", "list", args.path, "--json"], signal);
      const items = z.array(driveItem).parse(data);
      const query = args.query.toLowerCase();
      return paginate(items.filter((item) => !query || item.name?.toLowerCase().includes(query)), args);
    });

  register(server, "drive_info", "Get metadata for a remote Proton Drive item by absolute Drive path.",
    { path: drivePath }, async ({ path }, signal) => {
      const data = await cli("proton-drive", ["filesystem", "info", path, "--json"], signal);
      return { item: driveItem.parse(data) };
    });
}

// Project only documented metadata, including when the CLI returns extra fields.
const passListing = z.object({
  items: z.array(z.object({ title: z.string(), folder_id: z.string().nullish() })),
  folders: z.array(z.object({ folder_id: z.string(), folder_name: z.string() })),
});

export function registerPass(server, shareId) {
  register(server, "pass_list_items",
    "List active item titles and folder names in the configured Proton Pass vault. Query filters titles.",
    {
      ...pagination,
      reason: z.string().trim().min(1).max(300).regex(/^[^\x00-\x1f]+$/)
        .describe("Purpose of this lookup for the Proton Pass audit log."),
    }, async (args, signal) => {
      const data = await cli("pass-cli", [
        "item", "list", "--share-id", shareId, "--filter-state", "active", "--output", "json",
      ], signal, args.reason);
      const { items, folders } = passListing.parse(data);
      const names = new Map(folders.map((folder) => [folder.folder_id, folder.folder_name]));
      const query = args.query.toLowerCase();
      const matches = items.filter((item) => item.title.toLowerCase().includes(query));
      const page = paginate(matches, args);
      page.items = page.items.map((item) => ({ title: item.title, folder: names.get(item.folder_id) ?? null }));
      return page;
    });
}
