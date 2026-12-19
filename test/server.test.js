import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { loadAllAgents } from "../src/agents.js";
import { createServer } from "../src/index.js";

test("loadAllAgents loads all 6 SDD agents and their templates", () => {
  const agents = loadAllAgents();
  assert.equal(agents.length, 6);
  assert.deepEqual(
    agents.map((a) => a.id),
    [
      "criar-prd",
      "criar-techspec",
      "criar-tasks",
      "executar-task",
      "executar-qa",
      "executar-review",
    ]
  );

  const criarTasks = agents.find((a) => a.id === "criar-tasks");
  assert.equal(criarTasks.references.length, 2);
});

test("MCP server exposes tools, prompts, and resources end-to-end", async () => {
  const server = createServer();
  const client = new Client({ name: "test-client", version: "1.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);

  const toolsResult = await client.listTools();
  const toolNames = toolsResult.tools.map((t) => t.name);
  assert.ok(toolNames.includes("listar_agentes"));
  assert.ok(toolNames.includes("criar_prd"));
  assert.ok(toolNames.includes("criar_techspec"));
  assert.ok(toolNames.includes("criar_tasks"));
  assert.ok(toolNames.includes("executar_task"));
  assert.ok(toolNames.includes("executar_qa"));
  assert.ok(toolNames.includes("executar_review"));

  const prdResult = await client.callTool({
    name: "criar_prd",
    arguments: { prompt: "Sistema de login" },
  });
  const prdText = prdResult.content[0].text;
  assert.match(prdText, /Agente SDD: criar-prd/);
  assert.match(prdText, /Sistema de login/);
  assert.match(prdText, /references\/TEMPLATE\.md/);

  const promptsResult = await client.listPrompts();
  assert.equal(promptsResult.prompts.length, 6);

  const promptResult = await client.getPrompt({
    name: "criar-techspec",
    arguments: { prd: "login" },
  });
  assert.match(promptResult.messages[0].content.text, /Agente SDD: criar-techspec/);

  const resourcesResult = await client.listResources();
  assert.ok(resourcesResult.resources.length >= 12);

  await client.close();
  await server.close();
});
