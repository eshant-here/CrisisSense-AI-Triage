import fs from "fs";
import path from "path";

export type AgentPromptName =
  | "extractor.v1"
  | "prioritizer.v1"
  | "deduper.v1"
  | "planner.v1"
  | "auditor.v1";

const promptCache = new Map<AgentPromptName, string>();

/**
 * Loads and caches modular, versioned agent prompt templates from /prompts/*.md.
 */
export function loadAgentPrompt(name: AgentPromptName): string {
  const cached = promptCache.get(name);
  if (cached) return cached;

  const fullPath = path.join(process.cwd(), "prompts", `${name}.md`);
  const content = fs.readFileSync(fullPath, "utf8").trim();
  promptCache.set(name, content);
  return content;
}
