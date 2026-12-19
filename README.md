# lari-sdd-mcp

Servidor MCP (Model Context Protocol) para conectar os agentes SDD (**Spec-Driven Development**) a qualquer projeto e chamá-los sob demanda.

## Agentes disponíveis

| Tool MCP | Prompt MCP | Descrição |
| --- | --- | --- |
| `listar_agentes` | — | Lista todos os agentes SDD, argumentos e templates |
| `criar_prd` | `criar-prd` | Cria o Documento de Requisitos de Produto (`tasks/prd-[slug]/prd.md`) |
| `criar_techspec` | `criar-techspec` | Gera a especificação técnica (`tasks/prd-[slug]/techspec.md`) |
| `criar_tasks` | `criar-tasks` | Decompõe o PRD + TechSpec em `tasks.md` e `task_[num].md` |
| `executar_task` | `executar-task` | Implementa a próxima tarefa pendente do `tasks.md` |
| `executar_qa` | `executar-qa` | Valida a funcionalidade (E2E, unidade, integração, acessibilidade, responsividade) e gera `qa.md` |
| `executar_review` | `executar-review` | Revisa conformidade com regras, TechSpec e testes, gerando `codereview.md` |

Cada chamada retorna as instruções completas do agente junto com seus templates de referência inline (e, quando `project_path` é informado, também inspeciona `tasks/prd-*/` no projeto alvo).

## Como conectar em qualquer projeto

### Opção 1: Direto do GitHub (sem clonar manualmente)

Adicione na configuração de servidores MCP do seu cliente (Antigravity, Cursor, Claude Code, VS Code, etc.):

```json
{
  "mcpServers": {
    "lari-sdd": {
      "command": "npx",
      "args": ["-y", "github:larialbu/lari-sdd"]
    }
  }
}
```

### Opção 2: Repositório local

```bash
git clone https://github.com/larialbu/lari-sdd.git
cd lari-sdd
npm install
```

E configure no seu cliente MCP:

```json
{
  "mcpServers": {
    "lari-sdd": {
      "command": "node",
      "args": ["/CAMINHO/ABSOLUTO/PARA/lari-sdd/src/index.js"]
    }
  }
}
```

## Desenvolvimento e testes

```bash
npm test
```
