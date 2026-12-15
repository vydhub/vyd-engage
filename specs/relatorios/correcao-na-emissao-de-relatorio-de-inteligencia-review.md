---
forge_id: FRG-180
veredicto: aprovado
---
# Revisão independente — FRG-180

<!-- forge:medicoes -->
```
$ date -u
Tue Dec 15 03:10:48 UTC 2026
$ date -u
Tue Dec 15 03:29:16 UTC 2026
```
Medições rodadas em 15/12/2026, entre 03:10 e 03:29 UTC, contra a
`origin/main 97baf23d658b0f166d5f74303616d5faccd23dfa` do `vydhub/vyd-engage`,
a branch `forge/frg-180-correcao-na-emissao-de-relatorio-de-inteligencia` no
commit `f0ea22f16f9dddca84ac5d5bca54ab58d62fede8`, o banco vivo do Forge
`dzelgzesjfokrxqvesch` e um Postgres 16 local descartável (com pgvector e um
Redis local), criado e apagado nesta sessão só para rodar a suíte inteira do
servidor.
<!-- /forge:medicoes -->

Sou a revisora independente do VYD Forge. Não construí esta entrega. Li a spec,
o diff inteiro e o relatório do construtor, e refiz as medições do zero, com
harness próprio. Não reaproveitei os testes do construtor como prova.

## O que li

- `specs/correcao-na-emissao-de-relatorio-de-inteligencia.md`: a régua é a
  Definição de Concluído (itens 1 a 9, mais a "Prova pelo chamador real").
- `git diff origin/main...HEAD` inteiro: 7 arquivos. São eles
  `server/src/services/deepResearch/failureCause.ts` (novo),
  `server/src/services/deepResearchService.ts`,
  `server/src/__tests__/unit/deepResearchFailureCause.test.ts` (novo),
  `src/pages/DeepResearchView.tsx`, `src/types/deepResearch.ts`,
  `src/components/deepResearch/__tests__/DeepResearchFailedState.test.tsx`
  (novo) e o `-build.md`. Todos estão dentro do Território da spec.
- `specs/relatorios/correcao-na-emissao-de-relatorio-de-inteligencia-build.md`,
  só para saber onde desconfiar mais.
- Anexos: `forge.anexos_da_demanda` devolveu `{"ok": true, "anexos": []}`.

## O que medi, e com quê

### Fluxo de controle até a chamada (leitura)

- **Backend, detalhe:** `GET /api/v1/deep-research/:id` →
  `router.use(authenticate)` → `router.use(tenantScope)` → handler →
  `deepResearchService.findById(tenantId, id, !!isPlatformAdmin)` →
  `prisma.deepResearch.findFirst({ where: { id, tenantId } })` →
  `toClientResearch`. O `toClientResearch` calcula `falha` **antes** do
  `if (includePrompt) return`. Não há retorno anterior que pule o cálculo: o
  admin recebe `falha` e o texto cru, e o usuário comum recebe `falha` sem
  `promptUsed`, `providerResponseId` nem `providerError`.
- **Backend, lista:** o `findAll` passou a selecionar `providerError` e a mapear
  cada item por `toClientResearch(item, false)`, que sempre remove o texto cru.
- **Tentar de novo:** `PUT /:id` com `{status:'RESEARCHING'}` → `update`. Esse
  caminho já existia: zera `providerResponseId`/`providerError` e chama
  `maybeTrigger`. Nenhum caminho novo de disparo foi criado (R5).
- **Tela:** em `reportBody`, `hasReport` (só `COMPLETED` com markdown) vem
  primeiro, depois `item.status === 'FAILED'` → `FailedState`. O `StatusState`
  não trata mais `FAILED`. O `retry` lê `item` na hora do clique, e não há TDZ.

### Harness próprio pela rota HTTP real (temporário, não commitado)

O arquivo `server/src/__tests__/unit/zzRevisoraFrg180.test.ts` foi criado,
rodado e apagado, e não está na branch. Ele usa o `router` real de
`routes/deepResearch.ts`, o `authenticate` real com JWT assinado por
`generateAccessToken`, o `tenantScope` e o `errorHandler` reais, via
`supertest`. Só o Prisma foi substituído por mock, e o provedor de IA foi
desligado. Os ids (`t-rev`, `u-rev`, `rv1`) não são os do construtor. Saída
de 15/12/2026 03:16:42–03:16:44 UTC:

```
REV GET vendedor 200 {"id":"rv1","tenantId":"t-rev","title":"Cobre","status":"FAILED","variables":{},"template":null,"company":null,"falha":{"codigo":"chave_recusada","mensagem":"O motor de pesquisa recusou a chave de acesso configurada no servidor. Não é problema nos dados que você preencheu. Avise o administrador da plataforma."}}
REV GET admin 200 {"falha":{"codigo":"chave_recusada","mensagem":"O motor de pesquisa recusou a chave de acesso configurada no servidor. Não é problema nos dados que você preencheu. Avise o administrador da plataforma."},"providerError":"OpenRouter 401: {\"error\":{\"message\":\"User not found.\",\"code\":401}}"}
REV LIST 200 [{"id":"rv1",...,"status":"FAILED",...,"falha":{"codigo":"chave_recusada",...}},{"id":"rv2",...,"status":"DRAFT",...}]
REV PUT 200 {"where":{"id":"rv1"},"data":{"status":"RESEARCHING","providerResponseId":null,"providerError":null}} {"id":"rv1",...,"status":"RESEARCHING",...}
 ✓ src/__tests__/unit/zzRevisoraFrg180.test.ts  (4 tests) 42ms
      Tests  4 passed (4)
```

O harness também afirma `findFirst.where = { id: 'rv1', tenantId: 't-rev' }`
(multi-tenant) e que o corpo JSON do vendedor não contém `User not found`.

**Contra o código velho.** O mesmo harness rodou com
`server/src/services/deepResearchService.ts` trocado pelo da `origin/main`
(mecanismo: cópia de `git show origin/main:…` sobre o arquivo, depois
`git checkout HEAD --` e `cmp` confirmando a restauração), em
15/12/2026 03:16:53–03:16:54 UTC:

```
REV GET vendedor 200 {"id":"rv1","tenantId":"t-rev","title":"Cobre","status":"FAILED","variables":{},"template":null,"company":null}
 FAIL  … > GET /:id como vendedor: falha presente, cru ausente, tenant filtrado
 FAIL  … > GET /:id como platform admin: falha + cru
 FAIL  … > GET / (lista) como vendedor: falha sem cru
      Tests  3 failed | 1 passed (4)
restaurado
```

Na `origin/main`, o vendedor recebe a pesquisa FAILED **sem causa nenhuma**,
que é o defeito da spec. Também apareceu um achado pré-existente: a lista da
`origin/main` não passava por `toClientResearch`. Com um mock que devolve a
linha inteira, ela teria repassado o `providerError`. Na produção o `select`
da lista não pedia esse campo, então não havia vazamento. A entrega agora
pede `providerError` no `select` e o remove sempre na saída: o
`REV LIST` acima mostra que ele não sai.

### Harness próprio da tela, com os hooks reais (temporário, não commitado)

O arquivo `src/components/deepResearch/__tests__/zzRevisoraFrg180.test.tsx`
foi criado, rodado e apagado. Ele renderiza `DeepResearchView` com o
`useDeepResearchItem` e o `useDeepResearchActions` **reais** (TanStack Query
com `QueryClient` próprio). Só o `apiClient` foi substituído, e ele devolve
o corpo exato que a rota real deu ao vendedor acima. O construtor substituiu
os hooks inteiros. Saída de 15/12/2026 03:17:07–03:17:09 UTC:

```
REV TELA Não foi possível concluirO motor de pesquisa recusou a chave de acesso configurada no servidor. Não é problema nos dados que você preencheu. Avise o administrador da plataforma.Tentar de novo vai falhar do mesmo jeito até o administrador resolver.Tentar de novoRevisar
REV PUT args [["rv1",{"status":"RESEARCHING"}]]
 ✓ src/components/deepResearch/__tests__/zzRevisoraFrg180.test.tsx (1 test) 260ms
      Tests  1 passed (1)
```

### Suíte inteira do servidor com banco de verdade

O construtor não tinha Postgres nem Redis, e 69 testes de integração caíram
por `ECONNREFUSED`. Eu subi um Postgres 16 local (pgvector instalado) e um
Redis local, apliquei as 54 migrations com `npx prisma migrate deploy` e rodei
`cd server && npm test` (com `CI=true`, porque o script é `vitest` em modo
watch). A migration `20261020140100_publicacao_ensaio_2` falha de propósito:
ela é um ensaio da publicação. No banco local ela foi marcada com
`prisma migrate resolve --applied`. Resultado na branch, em 03:25:00–03:25:20
UTC:

```
 ✓ src/__tests__/unit/deepResearchFailureCause.test.ts  (32 tests) 10ms
 FAIL  src/__tests__/auth.test.ts > Auth Service > login > should login successfully with correct credentials
 Test Files  1 failed | 87 passed | 1 skipped (89)
      Tests  1 failed | 1039 passed | 144 skipped (1184)
```

A única falha é `Unique constraint failed on the fields: (token)` em
`prisma.refreshToken.create()`. Quando o `register` do `beforeEach` e o
`login` caem no mesmo segundo, os dois geram o mesmo refresh token. Medi se é
intermitente rodando `npx vitest run src/__tests__/auth.test.ts` 6 vezes de
cada lado, em 15/12/2026 03:26–03:27 UTC:

```
branch:      FAIL FAIL ok FAIL FAIL ok
origin/main: FAIL ok FAIL FAIL ok FAIL
```

É um defeito anterior à entrega, com a mesma taxa nos dois lados, em
`authService.ts`, que está fora do Território. A suíte completa da
`origin/main` passou numa rodada (`Tests 1008 passed | 144 skipped`) só porque
esse teste não colidiu naquela vez.

### Lint

`npm run lint` dá `✖ 482 problems (9 errors, 473 warnings)` e
`cd server && npm run lint` dá `✖ 354 problems (2 errors, 352 warnings)`. Os
números são **idênticos** na `origin/main 97baf23` (worktree destacado,
`npx eslint src/` nos dois lados). Os erros estão em `AutomationBuilder.tsx`,
`CompanyQuickSelect.tsx`, `ContactQuickSelect.tsx`, `StatusReasonDialog.tsx`,
`RibbonTabs.tsx`, `copilotService.ts` e `taskService.ts`, todos fora do
Território. `npx eslint` nos arquivos da entrega dá 0 erros na tela e
`4 problems (0 errors, 4 warnings)` no servidor, os quatro `no-explicit-any`
de linhas antigas de `deepResearchService.ts`.

### Outras medições

- `grep -rn "Revise os dados e solicite novamente" src/` → nenhuma linha,
  exit 1 (DoD 7).
- `git diff --stat origin/main...HEAD -- server/prisma/` → vazio (DoD 8, Restrição 1).
- `git diff origin/main...HEAD --stat -- docs/rotinas/` → vazio. O
  `vyd-engage` não tem `docs/rotinas/`, e a entrega não cria, remove nem
  altera nenhuma função `forge.*`. Bate com a seção "Impacto nas rotinas:
  Nenhum" da spec.
- **Publicação automática:** o manifesto `.forge/publicacao.json` da
  `origin/main` tem `"ativa": true` e banco Prisma. O classificador na versão
  fixada (`FERRAMENTA_REF 5e47776522b51f9a06ae7d6ac883e71c4da711e7`, lido de
  `.github/workflows/publicacao.yml` da `origin/main`, montado em worktree fora
  do repositório) rodou em 15/12/2026 03:17:24 UTC sobre `f0ea22f`:
  `node <ferramenta>/publicacao/bin/publicar.mjs conferir-pr --base origin/main --raiz /home/user/vyd-engage`
  → `conferência da PR: nada a apontar.`, exit 0. A entrega não tem migration,
  então não há aplicação a conferir no livro. A spec trouxe a declaração de
  banco que cabe ao caso: "Sem mudança de banco", com o motivo e a regra caso
  uma coluna fosse necessária. Nenhuma coluna foi criada.
- **Mapeamento de R1, lido contra a tabela:** a ordem das regras em
  `failureCause.ts` é a da tabela. Frases conferidas palavra por palavra com a
  spec. Nenhuma contém "revise". `classifyProviderError` nunca lança exceção e
  nunca devolve vazio (texto vazio, nulo ou de outro tipo vira `desconhecida`).
  Os dois padrões acrescentados pelo construtor, `OPENROUTER_API_KEY ausente`
  → `nao_configurado` e `OpenRouter retornou conteúdo vazio` →
  `sem_conteudo`, são textos que o próprio provedor escreve. Eles cabem nos
  códigos da tabela e não mudam o escopo.
- **Observação, não lacuna:** os padrões `/credit/i` e `/\b5\d\d\b/` vêm
  literalmente da spec ("credit", "5xx") e são largos. Um texto como
  `Invalid credentials` sem 401 cairia em `sem_credito`, e um 400 que cite o
  número 512 cairia em `indisponivel`. Hoje o servidor não escreve nenhum dos
  dois. Fica registrado para uma demanda futura, se o provedor mudar o molde.
- **Banco do Forge (FRG-158 · R7, aqui provando só "não mexeu no Forge"):**
  - `forge.demandas_em_voo` lista só a própria FRG-180, que não tem
    migration.
  - O digest do schema `public` pela consulta exata da rotina deu
    `f7e7991e1a0188b0cc756bf60914404f` / 1031 itens. Não bate com o número de
    referência (`cbe009cc…` / 993). **Não é desta demanda.** A entrega é
    Prisma, e o banco dela é o Postgres do Railway, não este. Nada desta
    revisão nem da entrega escreveu em `public`. O mesmo valor, 1031 itens, já
    estava medido em 14/12/2026 na revisão da demanda do `vyd-desk`
    (`specs/relatorios/alteracao-de-inclusao-pausa-sla-review.md`). O vyd-desk
    divide este banco, e o número de referência da rotina está velho.
  - `npm run conferir-corpos -- --live` com captura própria de `pg_proc`
    (15/12/2026 03:20:07 UTC): `142 (138 batem, 0 divergem, 0 sem função no banco, 4 não conferidas)`,
    `✓ corpo de função: arquivo × banco sem divergências.`, exit 0.
- **Zero resíduo:**
  - No banco do Forge rodaram só consultas de leitura, mais
    `forge.reservar_para_review` e `forge.tocar_reserva`. Não criei fixture
    nem avancei numeração.
  - Os dois harness foram apagados. `git status --short` ficou limpo antes de
    escrever este arquivo.
  - O Postgres e o Redis locais foram desligados e o diretório de dados foi
    apagado.
  - O construtor não deixou fixture nenhuma: a entrega não toca banco.

## Achados

Confirmo, com medição independente, o que o construtor relatou sobre R1 a R6:

- a causa chega a todo usuário do tenant;
- o texto cru só chega ao platform admin;
- a tela não culpa mais os dados;
- "Tentar de novo" re-solicita pelo caminho existente e trava o duplo clique;
- o aviso aparece para as causas que dependem do administrador;
- o teste falha contra a `origin/main`.

Duas divergências entre a letra da Definição de Concluído e o que medi. As duas
pesaram no veredicto e estão ditas aqui, não escondidas:

1. **DoD 1, "`cd server && npx vitest run` passa".** Com banco de verdade, a
   suíte dá 1 falha em 1184 testes. A falha é intermitente, anterior à
   entrega, aparece com a mesma taxa na `origin/main` e está em código fora do
   Território (`auth.test.ts` / `authService.ts`). O teste novo que o item
   exige (tabela de R1, 401 literal, `providerError` nulo) passa: 32 testes.
2. **DoD 6, "`npm run lint` passa".** O comando sai 1 com 9 erros, os mesmos
   9 da `origin/main`, todos em arquivos fora do Território. A Restrição 5 da
   spec diz que o lint e as regras de UI "valem para o bloco novo", e o bloco
   novo está limpo: 0 erros nos arquivos tocados. `check:colors` e `lint:css`
   saem 0. O cadastro do repositório marca `npm run lint` como não
   obrigatório. Corrigir esses 9 erros exigiria sair do Território, o que esta
   revisão não pode fazer nem pedir ao construtor.

Li os dois itens pela Restrição 5 e pelo Território da mesma spec: a entrega
não introduz falha nenhuma e não tem como zerar as que já existiam sem mudar
o escopo. Por isso não os conto como lacuna desta entrega. **Para a rotina de
Spec:** no `vyd-engage`, "`npm run lint` passa" e "a suíte do servidor passa"
não são alcançáveis hoje. A redação verificável é "nenhum erro novo nos
arquivos tocados" e "nenhuma falha que não exista na `origin/main`".

Nada a corrigir na branch: não achei defeito que quebre requisito da spec.
Esta revisão não fez nenhum commit de correção.

## Provas da rotina

npm run check:colors && npm run lint:css — exit 0 — 2026-12-15T03:20:32Z
npm test — exit 0 — 2026-12-15T03:20:48Z
npm run typecheck:ci — exit 0 — 2026-12-15T03:21:10Z
npm run build — exit 0 — 2026-12-15T03:21:33Z
npm run lint — exit 1 — 2026-12-15T03:21:56Z
cd server && npm run lint — exit 1 — 2026-12-15T03:22:01Z
cd server && npm run build — exit 0 — 2026-12-15T03:22:23Z
cd server && npm test — exit 1 — 2026-12-15T03:25:51Z
merge origin/main — 97baf23d658b0f166d5f74303616d5faccd23dfa — 2026-12-15T03:20:31Z
PR: nenhuma

As quatro linhas que não são `exit 0` são de comandos **não obrigatórios** no
cadastro. As causas estão em "Lint" e em "Suíte inteira do servidor com banco
de verdade", acima. Na raiz, `npm test` deu `Test Files 31 passed (31)` /
`Tests 186 passed (186)`, e `typecheck:ci` deu
`TypeScript errors: 249 (baseline: 263)`.

## Cobertura da prova

Os itens 1 a 9 seguem a numeração da Definição de Concluído. O item 10 é a
"Prova pelo chamador real (FRG-172)", que a DoD não numera. É a mesma
numeração do `-build.md`.

1. exercitado — `cd server && npm test` com Postgres e Redis locais: `deepResearchFailureCause.test.ts (32 tests)` passa; 1 falha intermitente anterior à entrega (`auth.test.ts`), com a mesma taxa na `origin/main` (ver "Suíte inteira do servidor com banco de verdade")
2. só por fixture — chamador de fora: o Postgres do Engage e a API publicada no Railway — reexercitei pela rota HTTP real (`router` + `authenticate` com JWT verdadeiro + `tenantScope` + `errorHandler`, via `supertest`) como vendedor e como platform admin, com Prisma substituído por mock; sem banco de produção nem preview acessível nesta execução
3. exercitado — meu harness rodou contra o `deepResearchService.ts` da `origin/main` (mecanismo: cópia + `git checkout HEAD --` + `cmp`), `Tests 3 failed | 1 passed (4)` colado acima
4. exercitado — `cd server && npm run build — exit 0 — 2026-12-15T03:22:23Z`
5. só por fixture — chamador de fora: a tela no preview publicado da branch (o login do preview exige VYD ID, que esta execução não tem) — reexercitei `DeepResearchView` em jsdom com os hooks reais do TanStack Query e só o `apiClient` substituído, devolvendo o corpo que a rota real deu ao vendedor; o texto contém a frase de R1 e não contém "Revise"
6. exercitado — `npm run build` exit 0, `check:colors` + `lint:css` exit 0, `npm run lint` exit 1 com os mesmos 9 erros da `origin/main`, nenhum nos arquivos da entrega (divergência da letra dita em "Achados")
7. exercitado — `grep -rn "Revise os dados e solicite novamente" src/` sem nenhuma linha
8. exercitado — `git diff --stat origin/main...HEAD -- server/prisma/` vazio
9. documental — o `-build.md` traz `## Cobertura da prova` com uma linha por item e as quatro palavras literais; conferi cada linha, e as duas `só por fixture` nomeiam o chamador ausente
10. não reexercitado — chamador de fora: operação da plataforma (troca da chave do OpenRouter no Railway e na conta do provedor, depois um relatório de Empresa e um de Segmento pela tela em `engage.vydhub.com`) — a spec diz que o aceite não espera por ela; nem o construtor nem esta revisão têm a credencial, nem devem ter

Peso no veredicto: o item 10 é pendência de operação declarada pela própria
spec. **Esta entrega, sozinha, não faz sair nenhum relatório.** Ela faz a tela
dizer o motivo verdadeiro até a chave ser trocada. Os itens 2 e 5 ficam sem a
ponta de produção (banco real e preview publicado), mas o fluxo de controle
até a chamada foi lido e reexercitado com os componentes reais em tudo o que
não é infraestrutura externa.

## Portão de horários deste relatório

```
$ node /home/user/vyd-forge/scripts/conferir-horarios.mjs --raiz /home/user/vyd-engage specs/relatorios/correcao-na-emissao-de-relatorio-de-inteligencia-review.md
Tue Dec 15 03:29:22 UTC 2026
conferir-horarios: limpo (1 arquivo(s))
exit=0
```

**Veredicto: ✅ APROVADO**
