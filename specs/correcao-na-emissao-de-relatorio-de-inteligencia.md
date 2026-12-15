---
forge_id: FRG-180
slug: correcao-na-emissao-de-relatorio-de-inteligencia
---
# Spec: a Inteligência de Mercado volta a emitir relatório, e a tela para de culpar os dados

> Escrita em 14/12/2026 pela **rotina de Spec do VYD Forge**, depois de uma
> rodada de entrevista (`forge.spec_perguntas`, `demand_id
> 033a3ac4-9b17-48b2-9cb7-158bf740e32b`, `round 1`).
>
> **Quem respondeu a rodada 1: a pessoa** (`respondida_pela_rotina = false`,
> `answered_at 2026-12-14 16:36:40.470885+00`). As respostas vêm assinadas
> como escritas em nome do **Kleber Bastos (gestor)**, com medição em produção,
> e dizem com todas as letras o que é relato de quem abriu o chamado e o que é
> leitura do gestor — a resposta 3 se declara "leitura minha, não confirmada
> com o Ricardo", e a resposta 5 declara que não sabe quanto tempo o Ricardo
> esperou na tela.
>
> Duas respostas carregam, no próprio texto, a marca de decisão a rever na
> aprovação (respostas 3 e 8) e estão reproduzidas em **Decisões assumidas**,
> em destaque. Elas não trazem a marca literal da Respondedora porque a rodada
> **não** foi respondida pela rotina; são decisões do gestor, declaradas por
> ele como pendentes de confirmação.
>
> **O briefing não tem anexo.** `forge.anexos_da_demanda` devolveu
> `{"ok": true, "anexos": []}` nesta execução: nada nesta spec vem de anexo.

<!-- forge:medicoes -->
```
$ date -u
Mon Dec 14 17:28:10 UTC 2026
$ date -u
Mon Dec 14 17:34:27 UTC 2026
```
Medições rodadas em 14/12/2026, entre 17:28 e 17:34 UTC, contra a
`origin/main 874c0da` do `vydhub/vyd-engage` e o banco vivo
`dzelgzesjfokrxqvesch` (schema `forge`).
<!-- /forge:medicoes -->

Conferente de horário rodado nesta branch antes do push, com a saída colada
como saiu (`specs/spec-sem-horario-inventado.md`, R7). O `vydhub/vyd-engage`
não tem o script `conferir-horarios` no seu `package.json`, então ele foi
rodado a partir do clone do `vydhub/vyd-forge`, apontando para o arquivo — a
spec do usuário não casa nenhum padrão do script e não exige bloco de medição
(FRG-146):

```
$ node /home/user/vyd-forge/scripts/conferir-horarios.mjs \
    --raiz /home/user/vyd-engage \
    specs/correcao-na-emissao-de-relatorio-de-inteligencia.md \
    specs/usuario/correcao-na-emissao-de-relatorio-de-inteligencia.md

Mon Dec 14 17:35:03 UTC 2026
conferir-horarios: limpo (2 arquivo(s))
```

## Objetivo

O Ricardo abriu a demanda dizendo que **não consegue emitir relatórios de
inteligência por cliente e por segmento**. A entrevista mediu o que está
acontecendo, e o resultado separa o problema em **duas coisas diferentes**,
que esta spec trata separadamente porque têm donos diferentes:

1. **Por que nenhum relatório sai.** O provedor de IA recusa a chave
   configurada no servidor. A resposta 2 da rodada 1 colou o erro gravado nas
   10 falhas: `providerError = 'OpenRouter 401:
   {"error":{"message":"User not found.","code":401}}'`. Isso **não é
   defeito de código** e **não tem conserto em código**: é a chave do
   OpenRouter usada em produção, e trocá-la é ação de operação do Kleber no
   Railway e na conta do OpenRouter. O construtor não pode fazer nem provar.
2. **Por que a tela mente sobre a causa.** Quando falha, a tela diz
   `'Houve um problema ao gerar o relatório. Revise os dados e solicite
   novamente.'` (`src/pages/DeepResearchView.tsx:172`, retrato de código vivo
   da `origin/main 874c0da` do `vydhub/vyd-engage`, lido em 14/12/2026 dentro
   do bloco de medição acima). Ela manda **revisar os dados**, e o problema
   não está nos dados. Pior: a causa real existe, está gravada em `providerError`, e é
   **apagada da resposta** antes de chegar a quem pediu —
   `server/src/services/deepResearchService.ts:76` remove `providerError` do
   payload de todo usuário que não é platform admin (mesmo retrato, mesma data,
   mesmo bloco de medição).

**O que esta demanda entrega em código é só o item 2**, e é o que o construtor
pode provar: a tela passa a dizer o motivo com todas as letras e a oferecer uma
nova tentativa sem exigir que a pessoa edite os dados. **O item 1 é pendência
de operação, nomeada nesta spec** (ver *Prova pelo chamador real*). Só a troca
da chave faz os relatórios voltarem a sair — isso está dito aqui porque a
resposta 8 pediu que estivesse.

### O que foi medido sobre o estado de hoje

Tudo nesta subseção vem da rodada 1, medida em produção pelo gestor em
14/12/2026; a spec não remediu o banco do Engage (ver *Restrições*).

| Fato | Fonte |
|---|---|
| As 10 pesquisas pedidas desde 10/11/2026 terminaram em `FAILED` — 3 do tipo Empresa, 7 do tipo Segmento, de três pessoas | resposta 1 |
| O pedido é aceito; a falha vem em segundos, do provedor | resposta 1 |
| Nenhuma ficou presa em "Pesquisa em andamento" e nenhuma gerou relatório (0 caracteres) | resposta 1 |
| A causa gravada nas 10 é a mesma: `OpenRouter 401 … "User not found."` | resposta 2 |
| Já funcionou: 14 relatórios concluídos entre 25/06/2026 e 25/09/2026 | resposta 4 |
| Último concluído: "EXXATA" (Empresa), em 25/09/2026 15:17 UTC | resposta 4 |
| Último Segmento concluído: "Segmento: mineradoras de pequeno porte — Minas Gerais", de 17/08/2026 | resposta 4 |
| Primeira falha registrada: 10/11/2026 15:06 UTC | resposta 4 |
| Atinge todo mundo: Ricardo Fabel (gestor, 4 pedidos), Leandro Hara (administrador, 5), Kleber Bastos (administrador, 1) | resposta 6 |
| Casos nomeados: "Mineração Cabaçal" (Empresa, 11/11/2026), "Segmento de  Minerio de Ferro no Brasil" (Segmento, falhada em 10/11/2026), "Minerio de Ferro" (Empresa, 10/12/2026), "Cobre" (Segmento, 13/11/2026) | resposta 7 |

Por que a mensagem honesta importa mesmo sendo "só" texto: entre 10/11/2026 e
10/12/2026, três pessoas pediram 10 pesquisas e as 10 responderam "revise os
dados". Não havia nada a revisar. O custo foi um mês de tentativas inúteis e
uma demanda aberta para descobrir uma causa que já estava gravada no banco.

## Usuários

- **Quem pede pesquisa** (vendedor, gestor, administrador do tenant) — hoje
  recebe "revise os dados" e não tem como saber que o problema é do servidor.
  É o Ricardo da demanda, e são o Leandro e o Kleber da resposta 6.
- **Platform admin** — já vê a causa técnica crua no painel de processamento
  (`src/components/deepResearch/AdminProcessPanel.tsx:72-76`, retrato da
  `origin/main 874c0da`, lido em 14/12/2026 dentro do bloco de medição
  acima). Para ele nada piora: o texto cru continua onde está.
- **Operação da plataforma (Kleber)** — dono da chave do provedor; é quem
  destrava o item 1.

## Requisitos

### Obrigatórios

**R1 — Classificar a falha do provedor em causa legível.** Uma função pura,
nova, recebe o texto gravado em `providerError` e devolve um código de causa e
uma frase para a pessoa. O mapeamento mínimo, derivado do que o próprio
servidor escreve hoje:

| Entrada (trecho reconhecido) | Código | Frase para a pessoa |
|---|---|---|
| `OpenRouter 401`, `401`, `User not found`, `Unauthorized` | `chave_recusada` | O motor de pesquisa recusou a chave de acesso configurada no servidor. **Não é problema nos dados que você preencheu.** Avise o administrador da plataforma. |
| `402`, `credit`, `Insufficient` | `sem_credito` | O motor de pesquisa está sem crédito contratado no momento. Avise o administrador da plataforma. |
| `429`, `rate limit` | `limite_temporario` | O motor de pesquisa atingiu o limite de uso no momento. Tente de novo em alguns minutos. |
| `Motor de pesquisa não configurado no servidor` (texto já escrito em `server/src/services/deepResearchService.ts:270`) | `nao_configurado` | A geração automática de relatórios não está configurada no servidor. Avise o administrador da plataforma. |
| `respondeu sem conteúdo`, `conteúdo vazio` | `sem_conteudo` | O motor de pesquisa respondeu sem conteúdo. Tente de novo. |
| `Tempo limite excedido` (texto já escrito em `server/src/jobs/deepResearchPoller.ts:95`) | `tempo_limite` | A pesquisa passou do tempo limite antes de terminar. Tente de novo. |
| `5xx`, `fetch failed`, `ECONNRESET`, `network` | `indisponivel` | O motor de pesquisa está indisponível no momento. Tente de novo em alguns minutos. |
| qualquer outro texto, ou `providerError` nulo/vazio numa pesquisa `FAILED` | `desconhecida` | Não foi possível concluir a pesquisa, e o motivo não foi identificado. Tente de novo; se persistir, avise o administrador da plataforma. |

Em nenhuma das frases aparece "revise os dados". Nenhuma frase repassa o texto
cru do provedor para quem não é platform admin.

**R2 — A API entrega a causa a quem pediu.** Para pesquisa com `status =
'FAILED'`, a resposta do backend passa a trazer um objeto de falha — nome
sugerido `falha`, com `codigo` e `mensagem` — para **todo** usuário
autenticado do tenant, platform admin ou não. O texto cru de `providerError`
continua saindo **apenas** para platform admin, exatamente como
`toClientResearch` já faz (`server/src/services/deepResearchService.ts:63-78`).
Vale para o detalhe (`GET /api/v1/deep-research/:id`) e, se a lista já carregar
status, também para a lista — mas o detalhe é o obrigatório.

**R3 — A classificação é derivada na leitura, sem mudança de banco.** O código
classifica a partir do `providerError` já gravado. Consequência pretendida e
exigida: as 10 pesquisas que já falharam (resposta 1) passam a exibir o motivo
certo **sem nova tentativa e sem migração** — inclusive os casos nomeados na
resposta 7. Ver *Decisões assumidas*, decisão D1.

**R4 — A tela diz o motivo, no lugar de culpar os dados.** No estado
`FAILED` de `src/pages/DeepResearchView.tsx` (função `StatusState`), o texto
fixo `'Houve um problema ao gerar o relatório. Revise os dados e solicite
novamente.'` sai e entra a frase vinda de R2. Quando a API não trouxer causa
(pesquisa antiga de outro formato, ou resposta sem o campo), a tela usa a
frase de `desconhecida` — nunca a frase atual.

**R5 — Tentar de novo sem reeditar.** No estado `FAILED`, além do botão
"Revisar" que já existe, a tela oferece uma ação que **re-solicita a mesma
pesquisa** sem abrir o editor: ela leva a pesquisa de volta a `RESEARCHING`
pelo caminho que já existe (`update` com `status: 'RESEARCHING'`, que já
limpa `providerResponseId` e `providerError` e redispara o `maybeTrigger` —
`server/src/services/deepResearchService.ts:214-217` e `244-246`). Nenhum
caminho novo de disparo é criado. Para as causas `chave_recusada`,
`sem_credito` e `nao_configurado`, a ação continua disponível, mas a frase
deixa claro que depende do administrador — tentar de novo sem a chave trocada
vai falhar igual, e a tela não deve fingir o contrário.

**R6 — Teste que falha contra o código de hoje.** A correção leva teste de
regressão, e ele tem de falhar contra a `origin/main` (regra do teste contra o
código velho, `docs/rotinas/prova-pelo-chamador-real.md` no `vydhub/vyd-forge`).
No mínimo: um teste de unidade do mapeamento de R1 (incluindo o texto literal
do 401 colado na resposta 2) e um teste de que o usuário não-platform-admin
recebe `falha.mensagem` e **não** recebe `providerError`.

### Fora do Escopo

- **Trocar a chave do OpenRouter, ou qualquer credencial.** Não é código, não
  é do construtor, e as travas da rotina de Build não alcançam o Railway nem a
  conta do provedor. É a pendência de operação nomeada em *Prova pelo chamador
  real*.
- **Escolher um cliente já cadastrado em Empresas do CRM** em vez de digitar o
  nome à mão no passo "1. Tipo de pesquisa". A resposta 3 colocou isso fora
  desta demanda, com todas as letras. Se virar pedido, é demanda própria.
- **Exportar em PDF.** A resposta 8 excluiu: não há relato nem registro de
  falha na exportação.
- **O estado "Pesquisa em andamento" preso.** A resposta 1 mediu que nenhuma
  pesquisa fica em andamento e a resposta 5 confirmou que não há nenhuma nesse
  estado hoje. O poller e o `DEEP_RESEARCH_STALE_AFTER_MS` ficam como estão.
- **Truncamento, continuação e completude do relatório** (`truncated`,
  `missingSections`, `continuarRelatorio`). São outro defeito, já tratado no
  código, e nenhuma das 10 falhas chegou perto disso: todas pararam com 0
  caracteres (resposta 1).
- **Refatorar as cores e classes legadas** de `DeepResearchView.tsx` para
  tokens do design system. O bloco novo nasce em conformidade; o resto do
  arquivo não é tocado por esta demanda.
- **Alertar o administrador por e-mail ou notificação** quando o provedor
  recusar a chave. É uma boa ideia e não foi pedida em nenhuma resposta.

## Impacto nas rotinas

**Nenhum.** A demanda é do `vydhub/vyd-engage`, que não tem `docs/rotinas/`
(conferido nesta execução em 14/12/2026, dentro do bloco de medição acima:
`ls docs/rotinas` → `No such file or directory`). Nenhuma função `forge.*` é criada, removida ou
alterada, e nenhum contrato que as rotinas usam (branches, webhook, formato
dos relatórios) muda.

## Restrições

1. **Sem mudança de banco.** Nenhuma migração Prisma, nenhuma coluna nova,
   nenhum enum novo. O `vydhub/vyd-engage` tem `.forge/publicacao.json` com
   `"ativa": true` (lido de `origin/main` nesta execução, em 14/12/2026, dentro
   do bloco de medição acima), então o regime de mudança destrutiva valeria — e
   é justamente
   por isso que esta spec o evita: não há objeto a apagar, renomear, trocar de
   tipo ou apertar. Se o construtor concluir que precisa de coluna, **ela é
   aditiva e nullable**, e a spec passa a exigir que ele diga isso no
   relatório; nada destrutivo entra nesta demanda.
2. **O texto cru do provedor não vaza.** `providerError` continua saindo só
   para platform admin. A frase que chega ao usuário comum é a da tabela de
   R1, nunca o texto do provedor — ele pode conter identificadores de conta.
3. **Nenhuma chave, token ou segredo entra no repositório**, em nenhum
   arquivo, nem em teste, nem em exemplo. O teste do 401 usa o texto da
   resposta 2, que não contém credencial.
4. **Multi-tenant.** Toda consulta continua filtrando por `tenantId`, como o
   serviço já faz.
5. **Gates verdes.** `npm run lint` na raiz (inclui `check:colors` e
   `lint:css`) e as regras de UI do `CLAUDE.md` valem para o bloco novo: sem
   hex/rgb literal, cor por token semântico.
6. **Comando git que compara com a branch padrão escreve `origin/main`.** A
   `main` local do clone nasce atrasada.

## Casos Extremos

| Caso | Comportamento exigido |
|---|---|
| Pesquisa `FAILED` antiga, com `providerError` nulo | Tela mostra a frase de `desconhecida`; nada quebra, nada diz "revise os dados". |
| `providerError` com texto que não casa nenhum padrão | Código `desconhecida`. A classificação nunca lança exceção nem devolve vazio. |
| Pesquisa `FAILED` cujo `providerError` traz dois números (ex.: corpo do provedor com `401` e outro código) | O primeiro padrão reconhecido na ordem da tabela de R1 vence; a ordem é fixa e testada. |
| Usuário clica em "tentar de novo" duas vezes seguidas | O segundo clique não cria disparo novo: `maybeTrigger` já é idempotente (só dispara se `RESEARCHING`, com prompt e sem `providerResponseId` — `server/src/services/deepResearchService.ts:282-283`). A tela desabilita a ação enquanto a chamada está no ar. |
| Pesquisa em `DRAFT`, `RESEARCHING` ou `COMPLETED` | Nada muda. O objeto de falha só existe em `FAILED`. |
| Platform admin olhando uma pesquisa `FAILED` | Vê a frase nova **e** o texto cru que já via; o painel de processamento não perde informação. |
| Pesquisa `COMPLETED` sem conteúdo (estado "Relatório indisponível") | Fora desta demanda; o texto fica como está. |
| Chave trocada e pesquisa re-solicitada | O caminho é o que já existe; nenhum código desta demanda participa do sucesso. |

## Definição de Concluído

Cada item é verificável por comando, consulta ou renderização.

1. `cd server && npx vitest run` passa, e entre os testes há um novo que cobre
   a tabela de R1, caso a caso, incluindo o texto literal do 401 da resposta 2
   e o caso `providerError` nulo. A saída colada no relatório mostra o arquivo
   de teste e a contagem.
2. `cd server && npx vitest run` tem um teste que chama o caminho de leitura
   de uma pesquisa `FAILED` **como usuário não-platform-admin** e afirma, no
   mesmo teste: `falha.mensagem` presente, `falha.codigo` presente,
   `providerError` **ausente**, `promptUsed` **ausente**.
3. **Teste contra o código velho:** pelo menos um dos testes de 1 e 2 **falha**
   contra a `origin/main`, com a saída de falha colada no relatório (`# fail`
   visível) e o mecanismo declarado (`git stash` do conserto, `git checkout`
   do arquivo da `origin/main`, ou cópia — o construtor escolhe e diz qual).
4. `cd server && npm run build` compila sem erro (é o typecheck do backend).
5. Na raiz, `npm test` passa, e entre os testes há um de componente que
   renderiza o estado `FAILED` com uma causa `chave_recusada` e afirma que o
   texto exibido **contém** a frase de R1 e **não contém** a palavra "Revise".
6. Na raiz, `npm run build` e `npm run lint` passam (o `lint` inclui
   `check:colors` e `lint:css`).
7. `grep -rn "Revise os dados e solicite novamente" src/` não devolve
   nenhuma linha.
8. `git diff --stat origin/main...HEAD` mostra **nenhum** arquivo em
   `server/prisma/migrations/` e nenhuma alteração em
   `server/prisma/schema.prisma` (Restrição 1). Se o construtor concluir que
   precisa de coluna aditiva, ele declara a exceção no relatório, com o motivo,
   e a migração é aditiva e nullable.
9. O relatório de build traz a seção `## Cobertura da prova`, com uma linha
   por item desta lista, usando as quatro palavras literais
   (`docs/rotinas/prova-pelo-chamador-real.md`, no `vydhub/vyd-forge`).

### Prova pelo chamador real (FRG-172)

O item que o gestor chama de "resolvido" na resposta 8 — **um relatório de
cada tipo, Empresa e Segmento, aberto completo na tela** — **não é provável
pelo construtor**, e esta spec não finge que é.

- **Veículo:** o Kleber troca a chave do OpenRouter usada em produção (no
  Railway, serviço da API do Engage, e na conta do OpenRouter), reinicia a
  API e, pelo painel em `engage.vydhub.com`, pede uma pesquisa do tipo
  **Empresa** e uma do tipo **Segmento**, até cada uma abrir o relatório
  completo na tela.
- **Quem executa:** Kleber Bastos (operação da plataforma). Não o construtor:
  as travas dele não alcançam o Railway nem a conta do provedor, e ele não tem
  — nem deve ter — a credencial.
- **O aceite da entrega espera por essa prova? Não.** O que o construtor
  entrega e o que a Revisora mede é a mensagem honesta, a causa chegando a
  quem pediu, a nova tentativa e os testes. O construtor classifica este item
  como `não exercitado`, com a frase de que ficou para a operação.
- **Por que não espera, dito em voz alta:** travar o aceite numa ação que o
  construtor não pode executar ocupa a janela de build por tempo
  indeterminado, esperando alguém que não está na fila. O custo de **não**
  esperar também é dito em voz alta: **esta entrega, sozinha, não faz sair
  nenhum relatório.** Enquanto a chave não for trocada, o Ricardo continua sem
  relatório — só que, a partir desta entrega, ele lê o motivo verdadeiro em vez
  de procurar erro nos dados que preencheu.
- **Prazo e válvula (decisão assumida — rever na aprovação):** a troca da
  chave é feita até **2 dias úteis depois de a entrega entrar na `main`**. Se
  não for, o gestor registra nota humana na demanda dizendo o que faltou, e a
  pendência vira demanda própria de operação — não reabre esta.
- **Exceção declarada:** se, no momento da troca, o provedor estiver sem
  crédito em vez de recusar a chave, a prova operacional vale igual, desde que
  a tela mostre `sem_credito` em vez de `chave_recusada` — é o mesmo
  comportamento sendo exercitado, com outra causa.

## Decisões assumidas

- **D1 — A causa é derivada na leitura, não gravada numa coluna nova.** Evita
  migração num repositório com publicação automática ativa e, de quebra, faz
  as 10 pesquisas já falhadas mostrarem o motivo certo sem nova tentativa
  (R3). O preço: a classificação lê um texto, e texto muda. O risco é contido
  porque **o texto é escrito pelo próprio servidor** (o molde
  `OpenRouter ${res.status}: …` de
  `server/src/services/deepResearch/providers/openrouter.ts:114`, e as frases
  literais de `deepResearchService.ts:270`, `:358`, `:367` e
  `deepResearchPoller.ts:95`), e porque todo padrão da tabela de R1 tem teste.
  Se o gestor preferir coluna, é mudança aditiva e cabe na mesma entrega.
- **D2 — O objeto de falha chega a todo usuário do tenant, não só a quem tem
  papel de administrador.** A resposta 6 mostra que a falha atinge vendedor,
  gestor e administrador igualmente; esconder a causa de quem pediu é o
  defeito que esta demanda existe para corrigir.
- **D3 — "Tentar de novo" continua habilitado mesmo quando a causa depende do
  administrador.** Desabilitar o botão esconderia que a pessoa não tem o que
  fazer; a frase explica a dependência, e tentar não causa dano (o disparo é
  idempotente).
- **D4 — O prazo de 2 dias úteis e a válvula da nota humana**, em *Prova pelo
  chamador real*, foram escolhidos por esta rotina. Nenhuma resposta fixou
  prazo.
- **D5 — Nomes de campo (`falha`, `codigo`, `mensagem`) e os códigos de causa
  são sugestões.** O construtor pode usar outros nomes, desde que a Definição
  de Concluído continue verificável como escrita.

### Em destaque — decisões do gestor declaradas como pendentes de confirmação

As duas respostas abaixo vieram marcadas, no próprio texto, como leitura ou
decisão do gestor a rever na aprovação. Estão reproduzidas aqui porque é na
aprovação que elas se confirmam ou caem.

- **Pergunta 3 — "por cliente" é o cartão Empresa que já existe.** Resposta,
  literal: *"Leitura minha, não confirmada com o Ricardo: 'por cliente' é o
  cartão Empresa que já existe, e não um pedido de função nova. Sustentação
  medida: minutos antes de abrir a demanda (11/11/2026 17:39 UTC) ele pediu uma
  pesquisa de cada tipo e as duas falharam ('Mineração Cabaçal', Empresa,
  11/11/2026 17:15 UTC, e 'Segmento', 11/11/2026 17:35 UTC); e em 24 e
  25/09/2026 ele tinha emitido cinco do tipo Empresa com sucesso. Escolher um
  cliente já cadastrado no CRM em vez de digitar o nome fica fora desta
  demanda."* — **se essa leitura estiver errada**, a demanda vira outra coisa
  (pedido de função nova), e esta spec não a atende.
- **Pergunta 8 — o que conta como resolvido, e o que não entra.** Resposta,
  literal: *"Decisão do gestor (assumida pelo Claude em nome do Kleber — rever
  na aprovação): resolvido é um relatório de cada tipo, Empresa e Segmento,
  aberto completo na tela. O PDF não entra: não há relato nem registro de
  falha na exportação. Sim para a tela dizer o motivo com todas as letras
  quando o motor de pesquisa estiver indisponível e deixar tentar de novo, em
  vez de mandar 'revisar os dados'. Atenção para a spec: a causa medida não é
  código. A chave do OpenRouter usada em produção é recusada pelo provedor
  (401 'User not found'), e trocar essa chave é ação de operação do Kleber no
  Railway e na conta do OpenRouter — o construtor não pode fazer nem provar. O
  que cabe em código é a parte da mensagem honesta de falha; a spec precisa
  separar as duas coisas e dizer que só a troca da chave faz os relatórios
  voltarem a sair."* — é a resposta que define a forma desta spec.

## Território

Arquivos que esta demanda pode tocar:

- `server/src/services/deepResearchService.ts` — classificação na leitura e
  `toClientResearch`.
- um arquivo novo para a função pura de classificação, em
  `server/src/services/deepResearch/` (nome a critério do construtor).
- `server/src/routes/deepResearch.ts` — só se a forma da resposta exigir.
- `server/src/__tests__/unit/` — testes novos.
- `src/types/deepResearch.ts` — tipo do objeto de falha.
- `src/pages/DeepResearchView.tsx` — estado `FAILED` (`StatusState`) e a ação
  de tentar de novo.
- `src/hooks/useDeepResearch.ts` — só se a ação de re-solicitar precisar de
  entrada própria.
- `src/components/deepResearch/` — teste de componente novo; o
  `AdminProcessPanel.tsx` só se precisar exibir a frase nova ao lado do texto
  cru.
- `specs/relatorios/correcao-na-emissao-de-relatorio-de-inteligencia-build.md`
  — relatório da entrega.

Fora do território: `server/prisma/`, os provedores em
`server/src/services/deepResearch/providers/` (o molde do erro deles não muda),
`server/src/jobs/deepResearchPoller.ts`, e qualquer arquivo de configuração de
ambiente com credencial.
