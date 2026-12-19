import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, "..");

export const AGENTS_SPEC = [
  { id: "criar-prd", toolName: "criar_prd", argType: "prompt" },
  { id: "criar-techspec", toolName: "criar_techspec", argType: "prd" },
  { id: "criar-tasks", toolName: "criar_tasks", argType: "prd" },
  { id: "executar-task", toolName: "executar_task", argType: "task" },
  { id: "executar-qa", toolName: "executar_qa", argType: "prd" },
  { id: "executar-review", toolName: "executar_review", argType: "prd" },
];

/**
 * Parses YAML-like frontmatter from a SKILL.md file.
 */
export function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { metadata: {}, body: content.trim() };
  }

  const metadata = {};
  for (const line of match[1].split(/\r?\n/)) {
    const sepIndex = line.indexOf(":");
    if (sepIndex === -1) continue;
    const key = line.slice(0, sepIndex).trim();
    let value = line.slice(sepIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    metadata[key] = value;
  }

  return { metadata, body: match[2].trim() };
}

/**
 * Loads an SDD agent definition and its reference templates from disk.
 */
export function loadAgent(spec, rootDir = REPO_ROOT) {
  const agentDir = path.join(rootDir, spec.id);
  const skillPath = path.join(agentDir, "SKILL.md");
  const rawSkill = fs.readFileSync(skillPath, "utf8");
  const { metadata, body } = parseFrontmatter(rawSkill);

  const referencesDir = path.join(agentDir, "references");
  const references = [];
  if (fs.existsSync(referencesDir)) {
    const files = fs
      .readdirSync(referencesDir)
      .filter((f) => f.endsWith(".md"))
      .sort();
    for (const filename of files) {
      const refContent = fs.readFileSync(
        path.join(referencesDir, filename),
        "utf8"
      );
      references.push({ filename, content: refContent });
    }
  }

  return {
    id: spec.id,
    toolName: spec.toolName,
    argType: spec.argType,
    name: metadata.name || spec.id,
    description: metadata.description || "",
    argumentHint: metadata["argument-hint"] || "",
    instructions: body,
    references,
  };
}

/**
 * Loads all configured SDD agents.
 */
export function loadAllAgents(rootDir = REPO_ROOT) {
  return AGENTS_SPEC.map((spec) => loadAgent(spec, rootDir));
}

/**
 * Inspects `<projectPath>/tasks/` for existing PRD folders when available.
 */
function inspectProjectTasks(projectPath) {
  if (!projectPath) return null;
  const tasksDir = path.join(projectPath, "tasks");
  if (!fs.existsSync(tasksDir)) {
    return `Diretório \`${tasksDir}\` ainda não existe neste projeto.`;
  }

  const entries = fs
    .readdirSync(tasksDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("prd-"))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (entries.length === 0) {
    return `Nenhuma pasta \`prd-*\` encontrada em \`${tasksDir}\`.`;
  }

  const lines = entries.map((entry) => {
    const files = fs
      .readdirSync(path.join(tasksDir, entry.name))
      .sort()
      .join(", ");
    return `- \`tasks/${entry.name}/\` (${files || "vazia"})`;
  });

  return `PRDs encontrados em \`${projectPath}\`:\n${lines.join("\n")}`;
}

/**
 * Builds the complete, self-contained instructions payload for an agent invocation.
 */
export function formatAgentPayload(agent, params = {}) {
  const sections = [];

  sections.push(`# Agente SDD: ${agent.name}`);
  if (agent.description) {
    sections.push(`> ${agent.description}`);
  }

  const contextLines = [];
  if (params.prompt) contextLines.push(`- **Prompt / Funcionalidade:** ${params.prompt}`);
  if (params.prd) contextLines.push(`- **PRD (--prd):** \`${params.prd}\``);
  if (params.task_number) contextLines.push(`- **Task alvo:** \`${params.task_number}\``);
  if (params.project_path) contextLines.push(`- **Projeto alvo:** \`${params.project_path}\``);

  if (contextLines.length > 0) {
    sections.push(`## Contexto da Chamada\n${contextLines.join("\n")}`);
  }

  const projectSummary = inspectProjectTasks(params.project_path);
  if (projectSummary) {
    sections.push(`## Estado Atual em \`tasks/\`\n${projectSummary}`);
  }

  sections.push(`## Instruções do Agente\n${agent.instructions}`);

  if (agent.references.length > 0) {
    sections.push("## Templates de Referência (inline)");
    for (const ref of agent.references) {
      sections.push(
        `### \`references/${ref.filename}\`\n\`\`\`markdown\n${ref.content.trim()}\n\`\`\``
      );
    }
  }

  return sections.join("\n\n");
}
