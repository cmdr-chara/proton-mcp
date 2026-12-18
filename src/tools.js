// Only errors intended for the caller may cross the MCP boundary.
export class ToolError extends Error {}

export function register(server, name, description, inputSchema, run, { readOnly = true } = {}) {
  server.registerTool(name, {
    description,
    inputSchema,
    annotations: { readOnlyHint: readOnly, destructiveHint: false, openWorldHint: true },
  }, async (args, { signal }) => {
    try {
      const result = await run(args, signal);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
        structuredContent: result,
      };
    } catch (error) {
      let text = "Request failed. Check connectivity and the service configuration.";
      if (error instanceof ToolError) text = error.message;
      if (error?.name === "TimeoutError") text = "Request timed out.";
      return { isError: true, content: [{ type: "text", text }] };
    }
  });
}
