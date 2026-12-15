/**
 * Causa legível de uma pesquisa FAILED (FRG-180).
 *
 * O `providerError` é texto escrito pelo próprio servidor (o molde
 * `OpenRouter ${status}: …` do provedor e as frases fixas do serviço e do
 * poller). Aqui ele vira um código de causa e uma frase para quem pediu — o
 * texto cru nunca sai daqui para o usuário comum: pode conter identificação de
 * conta do provedor.
 *
 * A classificação é feita na LEITURA (sem coluna nova): as pesquisas que já
 * falharam passam a mostrar o motivo certo sem nova tentativa.
 */

export type FailureCode =
  | 'chave_recusada'
  | 'sem_credito'
  | 'limite_temporario'
  | 'nao_configurado'
  | 'sem_conteudo'
  | 'tempo_limite'
  | 'indisponivel'
  | 'desconhecida';

export interface ResearchFailure {
  codigo: FailureCode;
  mensagem: string;
}

export const FAILURE_MESSAGES: Record<FailureCode, string> = {
  chave_recusada:
    'O motor de pesquisa recusou a chave de acesso configurada no servidor. Não é problema nos dados que você preencheu. Avise o administrador da plataforma.',
  sem_credito:
    'O motor de pesquisa está sem crédito contratado no momento. Avise o administrador da plataforma.',
  limite_temporario:
    'O motor de pesquisa atingiu o limite de uso no momento. Tente de novo em alguns minutos.',
  nao_configurado:
    'A geração automática de relatórios não está configurada no servidor. Avise o administrador da plataforma.',
  sem_conteudo: 'O motor de pesquisa respondeu sem conteúdo. Tente de novo.',
  tempo_limite: 'A pesquisa passou do tempo limite antes de terminar. Tente de novo.',
  indisponivel:
    'O motor de pesquisa está indisponível no momento. Tente de novo em alguns minutos.',
  desconhecida:
    'Não foi possível concluir a pesquisa, e o motivo não foi identificado. Tente de novo; se persistir, avise o administrador da plataforma.',
};

/**
 * Regras na ORDEM da tabela de R1 da spec: a primeira que casar vence (um
 * corpo de provedor pode trazer mais de um número). A ordem é testada.
 */
const RULES: ReadonlyArray<{ codigo: FailureCode; padroes: RegExp[] }> = [
  {
    codigo: 'chave_recusada',
    padroes: [/OpenRouter 401/i, /\b401\b/, /User not found/i, /Unauthorized/i],
  },
  { codigo: 'sem_credito', padroes: [/\b402\b/, /credit/i, /Insufficient/i] },
  { codigo: 'limite_temporario', padroes: [/\b429\b/, /rate[\s_-]?limit/i] },
  {
    codigo: 'nao_configurado',
    padroes: [
      /Motor de pesquisa não configurado no servidor/i,
      // `openrouter.ts` lança isto quando a variável some do ambiente.
      /OPENROUTER_API_KEY ausente/i,
    ],
  },
  {
    codigo: 'sem_conteudo',
    padroes: [/respondeu sem conteúdo/i, /conteúdo vazio/i],
  },
  { codigo: 'tempo_limite', padroes: [/Tempo limite excedido/i] },
  {
    codigo: 'indisponivel',
    padroes: [/\b5\d\d\b/, /fetch failed/i, /ECONNRESET/i, /network/i],
  },
];

/** Classifica o `providerError` gravado. Nunca lança, nunca devolve vazio. */
export function classifyProviderError(providerError: unknown): ResearchFailure {
  const texto = typeof providerError === 'string' ? providerError : '';
  if (texto.trim()) {
    for (const regra of RULES) {
      if (regra.padroes.some((p) => p.test(texto))) {
        return { codigo: regra.codigo, mensagem: FAILURE_MESSAGES[regra.codigo] };
      }
    }
  }
  return { codigo: 'desconhecida', mensagem: FAILURE_MESSAGES.desconhecida };
}
