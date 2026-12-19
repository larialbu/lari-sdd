#!/usr/bin/env node
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { formatAgentPayload, loadAllAgents } from "./agents.js";

const agents = loadAllAgents();

export function createServer() {
  const server = new McpServer({
    name: "lari-sdd-mcp",
    version: "1.0.0",
  });

  // Tool to list all available SDD agents
  server.tool(
    "listar_agentes",
    "Lista todos os agentes SDD disponíveis (PRD, TechSpec, Tasks, Execução de Task, QA e Code Review), com descrição, argumentos e templates.",
    {},
    async () => {
      const summary = agents
        .map((agent) => {
          const refs =
            agent.references.length > 0
              ? agent.references.map((r) => `\`${r.filename}\``).join(", ")
              : "nenhum";
          return [
            `### \`${agent.toolName}\` (\`${agent.id}\`)`,
            `- **Descrição:** ${agent.description}`,
            `- **Argumento:** \`${agent.argumentHint || "-"}\``,
            `- **Templates:** ${refs}`,
          ].join("\n");
        })
        .join("\n\n");

      return {
        content: [
          {
            type: "text",
            text: `# Agentes SDD Disponíveis\n\n${summary}`,
          },
        ],
      };
    }
  );

  // Register a dedicated tool, prompt, and resources for each SDD agent
  for (const agent of agents) {
    const toolSchema =
      agent.argType === "prompt"
        ? {
            prompt: z
              .string()
              .optional()
              .describe("Descrição da funcionalidade ou produto para o PRD."),
            project_path: z
              .string()
              .optional()
              .describe("Caminho absoluto do projeto onde o SDD será executado."),
          }
        : agent.argType === "task"
          ? {
              prd: z
                .string()
                .optional()
                .describe("Slug do PRD em tasks/prd-[slug]/."),
              task_number: z
                .string()
                .optional()
                .describe("Número opcional da task específica a executar."),
              project_path: z
                .string()
                .optional()
                .describe("Caminho absoluto do projeto onde o SDD será executado."),
            }
          : {
              prd: z
                .string()
                .optional()
                .describe("Slug do PRD em tasks/prd-[slug]/."),
              project_path: z
                .string()
                .optional()
                .describe("Caminho absoluto do projeto onde o SDD será executado."),
            };

    server.tool(agent.toolName, agent.description, toolSchema, async (params) => {
      const payload = formatAgentPayload(agent, params);
      return {
        content: [{ type: "text", text: payload }],
      };
    });

    const promptSchema =
      agent.argType === "prompt"
        ? {
            prompt: z
              .string()
              .optional()
              .describe("Descrição da funcionalidade ou produto."),
            project_path: z
              .string()
              .optional()
              .describe("Caminho absoluto do projeto alvo."),
          }
        : {
            prd: z
              .string()
              .optional()
              .describe("Slug da funcionalidade em tasks/prd-[slug]/."),
            project_path: z
              .string()
              .optional()
              .describe("Caminho absoluto do projeto alvo."),
          };

    server.prompt(agent.id, agent.description, promptSchema, async (params) => {
      const payload = formatAgentPayload(agent, params);
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: payload,
            },
          },
        ],
      };
    });

    server.resource(
      `${agent.id}-skill`,
      `sdd://agentes/${agent.id}/skill`,
      {
        description: `Instruções do agente ${agent.name}`,
        mimeType: "text/markdown",
      },
      async (uri) => ({
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text: agent.instructions,
          },
        ],
      })
    );

    for (const ref of agent.references) {
      server.resource(
        `${agent.id}-${ref.filename}`,
        `sdd://agentes/${agent.id}/references/${ref.filename}`,
        {
          description: `Template ${ref.filename} do agente ${agent.name}`,
          mimeType: "text/markdown",
        },
        async (uri) => ({
          contents: [
            {
              uri: uri.href,
              mimeType: "text/markdown",
              text: ref.content,
            },
          ],
        })
      );
    }
  }

  return server;
}

const isDirectExecution =
  process.argv[1] &&
  import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;

if (isDirectExecution) {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
