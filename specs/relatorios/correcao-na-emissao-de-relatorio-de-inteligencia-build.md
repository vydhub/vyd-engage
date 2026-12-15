---
forge_id: FRG-180
---
# Relatório de Build — FRG-180

## Autoavaliação (D15)

Rubrica definida ANTES do código (commit próprio), a partir dos requisitos
R1–R6, das Restrições e da Definição de Concluído de
`specs/correcao-na-emissao-de-relatorio-de-inteligencia.md`.

| Critério | Peso |
|---|---|
| R1 — função pura nova classifica `providerError` nos 8 códigos da tabela, na ordem fixa, nunca lança nem devolve vazio; nenhuma frase diz "revise os dados" | 20 |
| R2/R3 — a API (detalhe; lista se carregar status) entrega `falha {codigo, mensagem}` em `FAILED` a todo usuário do tenant, derivada na leitura; `providerError`/`promptUsed` continuam só para platform admin | 20 |
| R4 — a tela troca o texto fixo pela frase da API, com `desconhecida` como recuo; bloco novo só com tokens do DS | 15 |
| R5 — ação "Tentar de novo" re-solicita pela rota existente (`update` com `status: 'RESEARCHING'`), desabilitada enquanto a chamada está no ar; "Revisar" continua | 15 |
| R6 / DoD 1–3, 5 — testes de unidade (tabela inteira, 401 literal, nulo, ordem), de leitura como não-admin e de componente; ao menos um falha contra a `origin/main`, com saída e mecanismo declarados | 20 |
| Restrições e portões — sem migração/schema, território respeitado, portões de `forge.repos.portao_comandos` verdes, relatório completo (quatro seções, horários conferidos) | 10 |
