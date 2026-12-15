---
forge_id: FRG-180
---
# Relatório de Build — FRG-180

<!-- forge:medicoes -->
```
$ date -u
Tue Dec 15 02:28:46 UTC 2026
$ date -u
Tue Dec 15 02:50:02 UTC 2026
```
Medições rodadas em 15/12/2026, entre 02:28 e 02:50 UTC, nesta execução da
rotina de Build (demanda assumida nova, pelo `forge.claim_next`, evento 5581),
contra a `origin/main 97baf23d658b0f166d5f74303616d5faccd23dfa` do
`vydhub/vyd-engage`.
<!-- /forge:medicoes -->

## Autoavaliação (D15)

Rubrica definida ANTES do código, em commit próprio (`b44b07c`), a partir dos
requisitos R1–R6, das Restrições e da Definição de Concluído de
`specs/correcao-na-emissao-de-relatorio-de-inteligencia.md`.

| Critério | Peso |
|---|---|
| R1 — função pura nova classifica `providerError` nos 8 códigos da tabela, na ordem fixa, nunca lança nem devolve vazio; nenhuma frase diz "revise os dados" | 20 |
| R2/R3 — a API (detalhe; lista se carregar status) entrega `falha {codigo, mensagem}` em `FAILED` a todo usuário do tenant, derivada na leitura; `providerError`/`promptUsed` continuam só para platform admin | 20 |
| R4 — a tela troca o texto fixo pela frase da API, com `desconhecida` como recuo; bloco novo só com tokens do DS | 15 |
| R5 — ação "Tentar de novo" re-solicita pela rota existente (`update` com `status: 'RESEARCHING'`), desabilitada enquanto a chamada está no ar; "Revisar" continua | 15 |
| R6 / DoD 1–3, 5 — testes de unidade (tabela inteira, 401 literal, nulo, ordem), de leitura como não-admin e de componente; ao menos um falha contra a `origin/main`, com saída e mecanismo declarados | 20 |
| Restrições e portões — sem migração/schema, território respeitado, portões de `forge.repos.portao_comandos` verdes, relatório completo (quatro seções, horários conferidos) | 10 |

### O que foi construído

- `server/src/services/deepResearch/failureCause.ts` (novo): `classifyProviderError`
  devolve `{ codigo, mensagem }` percorrendo as regras **na ordem da tabela de R1**
  (a primeira que casa vence). Frases literais da spec. Nulo, vazio, não-string
  ou texto sem padrão → `desconhecida`; nunca lança.
  Acréscimo declarado ao mapeamento mínimo: `OPENROUTER_API_KEY ausente` (texto
  que `providers/openrouter.ts:15` lança) também cai em `nao_configurado`.
- `server/src/services/deepResearchService.ts`: `toClientResearch` passa a
  anexar `falha` quando `status === 'FAILED'`, para **todo** usuário; o
  `providerError`, o `providerResponseId` e o `promptUsed` continuam saindo só
  para platform admin. A lista (`findAll`) já carregava `status`, então passou a
  selecionar `providerError` só para derivar `falha` e o remove antes de
  responder. Filtro por `tenantId` intocado. Nenhuma mudança de banco.
- `src/types/deepResearch.ts`: tipos `DeepResearchFailureCode` e
  `DeepResearchFailure`; campo opcional `falha` no item.
- `src/pages/DeepResearchView.tsx`: o estado `FAILED` saiu do `StatusState` e
  virou `FailedState`, só com tokens (`border-border`, `bg-card`,
  `text-foreground`, `text-danger`): título "Não foi possível concluir", a frase
  vinda da API (recuo: frase de `desconhecida`), botão **"Tentar de novo"**
  (chama `updateResearch(id, { status: 'RESEARCHING' }, { silent: true })`, o
  caminho que já existe; desabilitado e "Solicitando…" enquanto a chamada está no
  ar) e o **"Revisar"** de sempre. Para `chave_recusada`, `sem_credito` e
  `nao_configurado` aparece também "Tentar de novo vai falhar do mesmo jeito até
  o administrador resolver." — o botão continua habilitado (D3).
- Testes: `server/src/__tests__/unit/deepResearchFailureCause.test.ts` (32) e
  `src/components/deepResearch/__tests__/DeepResearchFailedState.test.tsx` (6,
  renderiza a página `DeepResearchView` com os hooks de dados substituídos).

### Trajetória de notas

**Rodada 1 — 84/100.** Classificador, API, tela e testes prontos e verdes.
Pontos perdidos: (a) R5 pede que, nas causas que dependem do administrador, a
frase deixe claro que tentar de novo vai falhar igual — as frases fixas de R1
só dizem "avise o administrador" (−7); (b) o teste de componente, contra o
código velho, falhava por `role="alert"` ausente, não pelo texto "Revise" —
prova fraca do defeito (−4); (c) `tsc` do servidor recusou o teste novo
(indexação de `mock.calls`), descoberto só pelo `cd server && npm run build`
(−5).

**Rodada 2 — 93/100.** Corrigido (b): o teste afirma primeiro sobre o texto da
tela, e contra a `origin/main` falha com `expected '…Revise os dados e solicite
novamente.Revisar' not to contain 'Revise'`. Corrigido (c): asserção por
`toHaveBeenCalledWith(expect.objectContaining(…))`. Corrigido (a): nota extra só
para as três causas, sem alterar as frases de R1, com dois testes (aparece em
`chave_recusada`, não aparece em `limite_temporario`). Prettier reformatou duas
linhas antigas fora do que mudei; revertidas para manter o diff focado.

**Rodada 3 — sem ganho significativo; a nota fica em 93.** Os pontos que
sobram não se fecham neste ambiente nem no território:

- **`npm run lint` (raiz) não passa** — exit 1, `482 problems (9 errors, 473
  warnings)`; os 9 erros estão em `AutomationBuilder.tsx`, `CompanyQuickSelect.tsx`,
  `ContactQuickSelect.tsx`, `StatusReasonDialog.tsx`, `RibbonTabs.tsx`,
  `SupportWidget.tsx`, `SsoCallback.tsx` (e afins), todos fora do diff e do
  território; os arquivos tocados dão 0 erro no `eslint` direto. O item 6 da DoD
  pede `lint` verde: **não está**, e não posso consertar sem invadir território.
  O `check:colors` e o `lint:css`, que a DoD cita como parte do lint, passam. (−3)
- **Nenhum chamador real da tela foi exercitado**: o teste de componente é jsdom
  com hooks substituídos; não há preview publicado da branch nesta execução. (−2)
- A frase de recuo do front repete o texto de `desconhecida` do backend (duas
  constantes): se uma mudar, a outra não acompanha, e o teste do front compara
  com um literal próprio — medição que bate consigo mesma. (−1)
- Regex `\b5\d\d\b` de `indisponivel` pode pegar um número de três dígitos sem
  relação com HTTP num texto livre; só vale depois de todas as regras anteriores
  falharem. (−1)

## Para quem pediu

**O que foi feito.** Quando uma pesquisa de Inteligência de Mercado falhar, a
tela deixa de dizer "Revise os dados e solicite novamente" e passa a dizer o
motivo verdadeiro. No caso de hoje — a chave do motor de pesquisa recusada pelo
provedor — você vai ler: *"O motor de pesquisa recusou a chave de acesso
configurada no servidor. Não é problema nos dados que você preencheu. Avise o
administrador da plataforma."*, seguido de *"Tentar de novo vai falhar do mesmo
jeito até o administrador resolver."*

**O que muda para quem usa.**
- O motivo aparece para todo o time (vendedor, gestor, administrador), não só
  para o administrador da plataforma. O detalhe técnico do erro continua visível
  só para ele.
- As pesquisas que **já falharam** (inclusive "Mineração Cabaçal", "Cobre",
  "Minerio de Ferro") passam a mostrar o motivo assim que a mudança entrar no ar,
  sem pedir de novo.
- Há um botão **"Tentar de novo"**, que reenvia a mesma pesquisa sem abrir o
  editor. O **"Revisar"** continua para quando você quiser mudar algo.

**O que ficou em aberto, com todas as letras.**
- **Esta mudança, sozinha, não faz sair nenhum relatório.** Isso depende da
  troca da chave do OpenRouter, feita pelo administrador da plataforma (combinado
  na spec: até 2 dias úteis depois de entrar no ar). Até lá, o botão "Tentar de
  novo" vai falhar igual — e a tela avisa.
- A verificação na tela de verdade (navegador, ambiente publicado) não foi feita
  por esta rotina; a prova é por testes automatizados.
- Um verificador de estilo do projeto (`npm run lint`) já estava falhando antes
  desta mudança, em arquivos de outras telas; ele continua falhando, e nada desta
  entrega piorou isso.

## Provas da rotina

npm run check:colors && npm run lint:css — exit 0 — 2026-12-15T02:47:42Z
npm test — exit 0 — 2026-12-15T02:47:55Z
npm run typecheck:ci — exit 0 — 2026-12-15T02:48:13Z
npm run build — exit 0 — 2026-12-15T02:48:33Z
npm run lint — exit 1 — 2026-12-15T02:48:53Z
cd server && npm run lint — exit 1 — 2026-12-15T02:48:58Z
cd server && npm run build — exit 0 — 2026-12-15T02:49:17Z
cd server && npm test — exit 1 — 2026-12-15T02:49:35Z
merge origin/main — 97baf23d658b0f166d5f74303616d5faccd23dfa — 2026-12-15T02:47:41Z
PR: nenhuma

Notas sobre as linhas que não são `exit 0` (todos os quatro são **não
obrigatórios** em `forge.repos.portao_comandos`):

- `npm run lint` — `✖ 482 problems (9 errors, 473 warnings)`; nenhum erro nos
  arquivos tocados (ver Autoavaliação, rodada 3).
- `cd server && npm run lint` — `✖ 354 problems (2 errors, 352 warnings)`;
  `eslint` direto nos três arquivos de servidor tocados: `0 errors, 4 warnings`,
  os quatro `no-explicit-any` em linhas antigas de `deepResearchService.ts`.
- `cd server && npm test` — rodado com `CI=true` no ambiente, porque o script é
  `vitest` (watch). Numa rodada anterior sem `CI=true`
  (2026-12-15T02:46:33Z) o Vitest terminou a suíte e ficou esperando mudanças;
  eu o encerrei (exit 143). Resultado: `Test Files 5 failed | 83 passed | 1
  skipped (89)`, `Tests 69 failed | 971 passed | 144 skipped (1184)`. As 5
  falhas são as suítes de integração `src/__tests__/{auth,automations,funnels,
  leads,tasks}.test.ts`, que exigem Postgres e Redis (`Error: connect
  ECONNREFUSED 127.0.0.1:6379`, 56 ocorrências; não há `server/.env` neste
  ambiente). Nenhuma delas toca Deep Research. O arquivo novo, sozinho:
  `cd server && npx vitest run src/__tests__/unit/deepResearchFailureCause.test.ts`
  → `✓ … (32 tests)`, exit 0, 2026-12-15T02:49:36Z.
- `npm test` (raiz): `Test Files 31 passed (31)`, `Tests 186 passed (186)`,
  incluindo `DeepResearchFailedState.test.tsx (6 tests)`.
- `npm run typecheck:ci`: `TypeScript errors: 249 (baseline: 263)`.

### Migrations e publicação

O `vydhub/vyd-engage` tem `.forge/publicacao.json` com `"ativa": true` (banco
Prisma). **Esta entrega não tem nenhum arquivo de migration** (nem fase antes,
nem "depois") e não toca `server/prisma/`. Classificador da ferramenta fixada
(`FERRAMENTA_REF 5e47776522b51f9a06ae7d6ac883e71c4da711e7`, lido de
`.github/workflows/publicacao.yml` da `origin/main`, montada em worktree fora do
repositório), rodado no commit `a605c3966f3ae1eb23f8314f2557e8ab3c5456f5` em
2026-12-15T02:46:58Z:

```
$ node <ferramenta>/publicacao/bin/publicar.mjs conferir-pr --base origin/main --raiz /home/user/vyd-engage
conferência da PR: nada a apontar.
exit=0
```

Nenhuma edge (o manifesto traz `"edges": null`).

### Teste contra o código velho (DoD 3)

Mecanismo: `git checkout origin/main -- server/src/services/deepResearchService.ts
src/pages/DeepResearchView.tsx src/types/deepResearch.ts` (os testes novos e o
`failureCause.ts`, que nasceu nesta demanda, ficaram), rodar os testes, e
`git checkout HEAD -- <os mesmos três>` para restaurar; `git status` limpo
depois. Servidor, rodado em 15/12/2026 entre 02:33:28 e 02:33:31 UTC (`date -u`):

```
 FAIL  src/__tests__/unit/deepResearchFailureCause.test.ts > deepResearchService — leitura de pesquisa FAILED > usuário não-platform-admin recebe falha.codigo/mensagem, sem providerError nem promptUsed
AssertionError: expected undefined to be 'chave_recusada' // Object.is equality
 FAIL  src/__tests__/unit/deepResearchFailureCause.test.ts > deepResearchService — leitura de pesquisa FAILED > platform admin recebe a falha E o texto cru que já via
 FAIL  src/__tests__/unit/deepResearchFailureCause.test.ts > deepResearchService — leitura de pesquisa FAILED > FAILED antiga, com providerError nulo, vira desconhecida
 FAIL  src/__tests__/unit/deepResearchFailureCause.test.ts > deepResearchService — leitura de pesquisa FAILED > a lista também traz a causa, sem o texto cru
      Tests  4 failed | 28 passed (32)
exit=1
```

Front, rodado em 15/12/2026 entre 02:33:50 e 02:33:52 UTC (`date -u`), com a
versão do teste que afirma sobre o texto (4 testes naquele momento):

```
     × chave_recusada: mostra a frase de R1 e não manda revisar os dados 29ms
     × sem causa na resposta: usa a frase de desconhecida, nunca a antiga 5ms
     × "Tentar de novo" re-solicita a mesma pesquisa sem abrir o editor e trava o duplo clique 214ms
     ✓ "Revisar" continua abrindo o editor 62ms
 FAIL  src/components/deepResearch/__tests__/DeepResearchFailedState.test.tsx > DeepResearchView — estado FAILED > chave_recusada: mostra a frase de R1 e não manda revisar os dados
AssertionError: expected 'Inteligência de MercadoMineração Caba…' not to contain 'Revise'
Received: "Inteligência de MercadoMineração CabaçalVoltarEditarNão foi possível concluirHouve um problema ao gerar o relatório. Revise os dados e solicite novamente.Revisar"
      Tests  3 failed | 1 passed (4)
exit=1
```

Os 28 testes do servidor que passaram contra o código velho são os da tabela de
R1, porque `failureCause.ts` é módulo novo: para eles vale `não aplicável: não
existe código anterior`.

### DoD 7 e 8

```
$ grep -rn "Revise os dados e solicite novamente" src/; echo "grep exit=$?"
grep exit=1
$ git diff --stat origin/main...HEAD -- server/prisma/
(nenhuma linha)
```

### Território e resíduo

Arquivos do diff `origin/main...HEAD`: os seis listados em "O que foi
construído" mais este relatório — todos dentro do território da spec. Os
`package-lock.json` (raiz e `server/`) que o `npm install` reescreveu foram
restaurados antes do commit. Nenhum banco foi escrito: as únicas chamadas ao
conector foram as funções `forge.*` da rotina (reserva, sinal de vida, anexos —
lista vazia).

### Portão de horários deste relatório

Saída colada abaixo depois de rodar, do clone do `vyd-forge`,
`node scripts/conferir-horarios.mjs --raiz /home/user/vyd-engage specs/relatorios/correcao-na-emissao-de-relatorio-de-inteligencia-build.md`:

```
Tue Dec 15 02:51:09 UTC 2026
conferir-horarios: limpo (1 arquivo(s))
exit=0
```

## Cobertura da prova

Os itens 1 a 9 seguem a numeração da Definição de Concluído; o item 10 é o da
seção "Prova pelo chamador real (FRG-172)", que a DoD não numera.

1. exercitado — `cd server && npx vitest run`: `deepResearchFailureCause.test.ts (32 tests)` com a tabela de R1 caso a caso, o 401 literal da resposta 2 e o `providerError` nulo; saída em "Provas da rotina"
2. só por fixture — chamador de fora: a rota `GET /api/v1/deep-research/:id` (Express, `authenticate` + `tenantScope`) — o teste chama `deepResearchService.findById(tenant, id, false)` com Prisma substituído por mock; a rota só repassa `!!req.user.isPlatformAdmin` e não foi exercitada por HTTP nesta execução
3. exercitado — os testes novos rodados contra os três arquivos da `origin/main` (mecanismo `git checkout`), com `FAIL`/`×` e `exit=1` colados em "Teste contra o código velho"
4. exercitado — `cd server && npm run build — exit 0 — 2026-12-15T02:49:17Z`
5. só por fixture — chamador de fora: a tela no preview publicado da branch (painel) — o teste renderiza a página `DeepResearchView` em jsdom com os hooks de dados substituídos; não há preview publicado nesta execução
6. exercitado — `npm run build` exit 0 e `check:colors` + `lint:css` exit 0; **`npm run lint` exit 1**, com 9 erros anteriores à demanda, todos fora do território (o item, como escrito, não está cumprido)
7. exercitado — `grep -rn "Revise os dados e solicite novamente" src/` sem nenhuma linha (exit 1), colado em "DoD 7 e 8"
8. exercitado — `git diff --stat origin/main...HEAD -- server/prisma/` vazio; nenhuma coluna aditiva foi necessária
9. documental — esta seção existe neste relatório
10. não exercitado — chamador de fora: operação da plataforma (Kleber Bastos, troca da chave do OpenRouter no Railway e na conta do provedor, depois um relatório de Empresa e um de Segmento pela tela em `engage.vydhub.com`) — ficou para a operação, como a spec determina; o construtor não tem nem deve ter a credencial
