---
forge_id: FRG-180
slug: correcao-na-emissao-de-relatorio-de-inteligencia
---
# Inteligência de Mercado: a tela vai parar de culpar os seus dados

## O que muda para você

Hoje, quando uma pesquisa de Inteligência de Mercado falha, a tela diz que
houve um problema e manda **revisar os dados e solicitar de novo**. Essa frase
está errada na maioria das vezes: os dados que você preencheu estão certos, e
o problema está no serviço de inteligência artificial que gera a pesquisa —
nada que você possa consertar preenchendo o formulário de outro jeito.

Depois desta mudança, a tela passa a dizer **o motivo de verdade**, com todas
as letras, e oferece um botão para tentar de novo sem precisar reabrir e
reeditar a pesquisa.

Uma coisa precisa ficar clara desde já, porque é a parte mais importante:
**esta mudança, sozinha, não faz os relatórios voltarem a sair.** Ela conserta
a informação que a tela te dá. O que faz os relatórios voltarem é uma troca de
credencial do serviço de pesquisa, feita pelo administrador da plataforma —
está explicada mais abaixo.

## Por que esta mudança está sendo feita

Você relatou que não consegue emitir relatórios nem por cliente nem por
segmento. Nós fomos medir, e encontramos o seguinte:

- **Realmente nenhum relatório está saindo.** Das pesquisas pedidas desde 10 de
  novembro de 2026, todas terminaram em "Não foi possível concluir" — tanto as
  de Empresa quanto as de Segmento, e de três pessoas diferentes, não só você.
- **Isso já funcionou.** Houve relatórios concluídos com sucesso entre junho e
  setembro de 2026; o último saiu em 25 de setembro de 2026. Portanto é uma
  correção, não um recurso que nunca existiu.
- **A causa é sempre a mesma, e já estava registrada:** o serviço de
  inteligência artificial que faz a pesquisa está **recusando a credencial de
  acesso** configurada no nosso servidor. Ele recusa em segundos, antes de
  pesquisar qualquer coisa.
- **Essa causa nunca chegou até você.** Ela ficava guardada só para o
  administrador da plataforma. Para você, a tela mostrava "revise os dados" —
  e não havia nada a revisar.

O resultado foi cerca de um mês de tentativas inúteis, porque a tela apontava
para o lugar errado. É isso que esta mudança corrige.

## Como fica na prática

Quando uma pesquisa falhar, em vez da frase genérica de hoje, você verá na
tela:

1. **O título "Não foi possível concluir"**, como já é hoje.
2. **A frase que explica o motivo**, escolhida conforme o que realmente
   aconteceu. Por exemplo:
   - quando a credencial do serviço de pesquisa é recusada: *"O motor de
     pesquisa recusou a chave de acesso configurada no servidor. Não é problema
     nos dados que você preencheu. Avise o administrador da plataforma."*
   - quando o serviço está sem crédito contratado: a tela diz isso, e que o
     administrador precisa ser avisado.
   - quando o serviço atingiu um limite momentâneo ou está fora do ar: a tela
     diz isso e sugere tentar de novo em alguns minutos.
   - quando a pesquisa passou do tempo limite, ou o serviço respondeu sem
     conteúdo: a tela diz isso e você pode tentar de novo.
   - quando o motivo não for identificado: a tela diz exatamente isso — que não
     foi possível identificar o motivo — em vez de inventar uma causa.
3. **Um botão para tentar de novo** ali mesmo, que reenvia a mesma pesquisa sem
   abrir o editor. O botão "Revisar", que você já conhece, continua existindo
   para quando você quiser mesmo mudar alguma coisa.

Em nenhuma dessas situações a tela vai mandar você revisar os seus dados.

Importante: quando a causa for a credencial recusada ou a falta de crédito,
**tentar de novo vai falhar igual** até o administrador resolver — e a frase na
tela diz isso, para você não ficar tentando sem saber.

As pesquisas que **já falharam** também passam a mostrar o motivo certo assim
que a mudança entrar no ar. Você não precisa pedir de novo para entender o que
aconteceu com elas.

## O que não muda e o que ficou de fora

- **Os dois tipos de pesquisa continuam os mesmos:** Empresa e Segmento. Nada
  muda no formulário nem na forma de pedir.
- **Escolher um cliente já cadastrado** na sua base de empresas, em vez de
  digitar o nome à mão, **não entra** nesta mudança. Se isso for desejado, vira
  um pedido próprio.
- **A exportação em PDF não entra.** Não houve nenhum relato nem registro de
  falha ao exportar, então nada foi mexido ali.
- **Pesquisas travadas em "Pesquisa em andamento" não entram.** Medimos e não
  existe nenhuma nesse estado: as falhas acontecem em segundos, não ficam
  penduradas.
- **O conteúdo e a qualidade dos relatórios não mudam.** Esta entrega não mexe
  em como o relatório é escrito, quantos capítulos tem ou como é apresentado.
- **A aparência do resto da tela não muda.** Só o bloco de falha é reescrito.
- **Avisar o administrador automaticamente** (por e-mail ou notificação)
  quando o serviço recusar a credencial não entra nesta mudança.

## Como você vai saber que ficou pronto

- Ao abrir uma pesquisa que falhou, você lê **um motivo específico** na tela, e
  **em nenhum lugar** aparece a frase "Revise os dados e solicite novamente".
- As pesquisas antigas que falharam também mostram um motivo, em vez da frase
  genérica.
- Existe um botão que reenvia a pesquisa direto da tela de falha, sem abrir o
  editor.
- Quando o problema for do serviço de pesquisa, a tela diz com todas as letras
  que não é problema nos seus dados, e a quem recorrer.
- **A prova final, que depende do administrador:** com a credencial trocada,
  sai **um relatório de Empresa e um de Segmento**, completos na tela. Essa
  parte não é feita por quem programa — é a troca de credencial no serviço de
  pesquisa, feita pelo administrador da plataforma, e combinamos que ela
  acontece em até **2 dias úteis** depois de a mudança entrar no ar. Se não
  acontecer nesse prazo, isso é registrado e vira um pedido próprio de
  operação.

## O que ficou decidido sem perguntar

- **Que "por cliente", no seu pedido, significa a pesquisa de Empresa que já
  existe** — e não um pedido para escolher um cliente já cadastrado na base.
  Essa leitura foi feita por nós e **não foi confirmada com você**. Se estiver
  errada, o pedido é outro e esta mudança não o atende: vale corrigir na
  aprovação.
- **Que "resolvido" significa um relatório de cada tipo aberto completo na
  tela**, e que a exportação em PDF fica de fora. Isso foi decidido pelo gestor
  e está marcado para ser reconfirmado na aprovação.
- **Que o motivo da falha é descoberto a partir do registro que o sistema já
  guarda**, em vez de passar a guardar um dado novo. Foi escolhido assim por
  ser mais simples, não exigir mudança na base de dados e, de quebra, fazer as
  pesquisas que já falharam mostrarem o motivo certo na hora.
- **Que o motivo aparece para todas as pessoas do seu time**, e não só para
  quem é administrador. Como a falha atinge vendedor, gestor e administrador
  igualmente, esconder o motivo de quem pediu é justamente o defeito que esta
  mudança corrige.
- **Que o botão de tentar de novo continua disponível mesmo quando a solução
  depende do administrador.** Desabilitá-lo esconderia o motivo; preferimos
  deixar o botão e explicar na frase que a solução não está na sua mão.
- **Que o prazo de 2 dias úteis para a troca da credencial, e o registro
  formal caso ela não aconteça, foram definidos por nós.** Ninguém fixou esse
  prazo — ele pode ser mudado na aprovação.
- **Que o texto técnico do erro continua restrito ao administrador da
  plataforma.** Você recebe a explicação em linguagem comum; o detalhe técnico
  não é exibido porque pode conter identificação de conta.
