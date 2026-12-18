import { z } from "zod";
import { register, ToolError } from "./tools.js";

const models = z.object({
  data: z.array(z.object({
    id: z.string(),
    name: z.string().optional(),
    description: z.string().optional(),
    max_context_length: z.number().optional(),
    archived: z.boolean().optional(),
    capabilities: z.record(z.string(), z.boolean()).optional(),
  })),
});

const completion = z.object({
  choices: z.array(z.object({
    message: z.object({ content: z.string() }),
    finish_reason: z.string().nullish(),
  })).min(1),
  usage: z.object({
    prompt_tokens: z.number(),
    completion_tokens: z.number(),
    total_tokens: z.number(),
  }).optional(),
});

export function registerLumo(server, apiKey) {
  async function request(endpoint, signal, body) {
    const response = await fetch(`https://lumo-api.proton.me/v1/${endpoint}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(body ? 120000 : 30000)]),
    });
    if (!response.ok) {
      const hints = {
        401: "Check LUMO_API_KEY.",
        402: "Check the Lumo credit balance.",
        429: "Try again later.",
      };
      throw new ToolError(`Lumo returned HTTP ${response.status}. ${hints[response.status] ?? ""}`.trim());
    }
    return response.json();
  }

  register(server, "lumo_models", "List current Lumo models, capabilities and context limits.", {},
    async (_, signal) => {
      const { data } = models.parse(await request("models", signal));
      return { models: data.filter((model) => !model.archived) };
    });

  register(server, "lumo_chat", "Send a text conversation to Proton Lumo. Uses paid API credits.",
    {
      model: z.string().trim().min(1).max(100).default("lumo-lite"),
      messages: z.array(z.object({
        role: z.enum(["system", "user", "assistant"]),
        content: z.string().min(1).max(100000),
      })).min(1).max(100),
      reasoning_effort: z.enum(["none", "medium", "high", "max"]).optional(),
      max_tokens: z.int().min(1).max(16384).default(2048),
    }, async (args, signal) => {
      const data = completion.parse(await request("chat/completions", signal, args));
      const choice = data.choices[0];
      return { text: choice.message.content, finishReason: choice.finish_reason, usage: data.usage };
    }, { readOnly: false });
}
