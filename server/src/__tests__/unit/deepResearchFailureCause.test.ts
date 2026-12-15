// FRG-180 — a tela parava de culpar os dados. Aqui: (1) a tabela de R1 da spec,
// caso a caso e na ordem; (2) o caminho de leitura de uma pesquisa FAILED como
// usuário comum entrega a causa (`falha`) e NÃO entrega o texto cru do provedor
// nem o prompt.
import { describe, it, expect, vi } from 'vitest';
import { prismaMock } from '../helpers/prismaMock.js';

vi.mock('../../utils/logger.js', () => ({
  __esModule: true,
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('../../services/deepResearch/deepResearchProvider.js', () => ({
  __esModule: true,
  getProvider: vi.fn(() => null),
}));

import {
  classifyProviderError,
  FAILURE_MESSAGES,
} from '../../services/deepResearch/failureCause.js';
import { deepResearchService } from '../../services/deepResearchService.js';

// Texto literal gravado nas 10 falhas de produção (resposta 2 da rodada 1).
const ERRO_401_PRODUCAO = 'OpenRouter 401: {"error":{"message":"User not found.","code":401}}';

describe('classifyProviderError — tabela de R1', () => {
  const casos: Array<[string, string | null | undefined, string]> = [
    ['401 literal de produção', ERRO_401_PRODUCAO, 'chave_recusada'],
    ['OpenRouter 401 sem corpo', 'OpenRouter 401: ', 'chave_recusada'],
    ['User not found sozinho', 'User not found.', 'chave_recusada'],
    ['Unauthorized', 'Request failed: Unauthorized', 'chave_recusada'],
    ['402', 'OpenRouter 402: {"error":{"message":"Payment required"}}', 'sem_credito'],
    ['credit', 'Not enough credits on this account', 'sem_credito'],
    ['Insufficient', 'Insufficient balance', 'sem_credito'],
    ['429', 'OpenRouter 429: too many requests', 'limite_temporario'],
    ['rate limit', 'Rate limit exceeded for model', 'limite_temporario'],
    [
      'não configurado (texto do serviço)',
      'Motor de pesquisa não configurado no servidor (verifique a chave do provedor, ex.: OPENROUTER_API_KEY).',
      'nao_configurado',
    ],
    ['chave ausente (texto do provedor)', 'OPENROUTER_API_KEY ausente', 'nao_configurado'],
    [
      'sem conteúdo (texto do serviço)',
      'O motor de pesquisa respondeu sem conteúdo. Tente novamente.',
      'sem_conteudo',
    ],
    ['conteúdo vazio (texto do provedor)', 'OpenRouter retornou conteúdo vazio.', 'sem_conteudo'],
    [
      'tempo limite (texto do poller)',
      'Tempo limite excedido ao gerar a pesquisa. Tente novamente.',
      'tempo_limite',
    ],
    ['5xx', 'OpenRouter 503: Service Unavailable', 'indisponivel'],
    ['fetch failed', 'TypeError: fetch failed', 'indisponivel'],
    ['ECONNRESET', 'read ECONNRESET', 'indisponivel'],
    ['network', 'Network error while streaming', 'indisponivel'],
    ['texto que não casa', 'Falha ao gerar a pesquisa.', 'desconhecida'],
    ['nulo', null, 'desconhecida'],
    ['indefinido', undefined, 'desconhecida'],
    ['vazio', '   ', 'desconhecida'],
  ];

  it.each(casos)('%s → código esperado', (_nome, entrada, codigo) => {
    const r = classifyProviderError(entrada);
    expect(r.codigo).toBe(codigo);
    expect(r.mensagem).toBe(FAILURE_MESSAGES[r.codigo]);
  });

  it('o 401 de produção vira a frase de chave recusada, que isenta os dados', () => {
    const r = classifyProviderError(ERRO_401_PRODUCAO);
    expect(r).toEqual({ codigo: 'chave_recusada', mensagem: FAILURE_MESSAGES.chave_recusada });
    expect(r.mensagem).toContain('Não é problema nos dados que você preencheu.');
  });

  it('ordem fixa: o primeiro padrão da tabela vence quando há dois números', () => {
    expect(classifyProviderError('OpenRouter 500: upstream said 401').codigo).toBe(
      'chave_recusada'
    );
    expect(classifyProviderError('OpenRouter 429: credit check pending').codigo).toBe(
      'sem_credito'
    );
    expect(classifyProviderError('OpenRouter 502: rate limit upstream').codigo).toBe(
      'limite_temporario'
    );
  });

  it('nenhuma frase manda revisar os dados nem repete o texto cru', () => {
    for (const msg of Object.values(FAILURE_MESSAGES)) {
      expect(msg.trim()).not.toBe('');
      expect(msg.toLowerCase()).not.toContain('revise');
    }
    expect(classifyProviderError(ERRO_401_PRODUCAO).mensagem).not.toContain('User not found');
  });
});

describe('deepResearchService — leitura de pesquisa FAILED', () => {
  const failedRow = {
    id: 'r1',
    tenantId: 't1',
    title: 'Mineração Cabaçal',
    status: 'FAILED',
    promptUsed: 'PROMPT CONFIDENCIAL',
    providerResponseId: null,
    providerError: ERRO_401_PRODUCAO,
    variables: {},
    template: { id: 'tpl', name: 'Empresa' },
    company: null,
  };

  it('usuário não-platform-admin recebe falha.codigo/mensagem, sem providerError nem promptUsed', async () => {
    prismaMock.deepResearch.findFirst.mockResolvedValue(failedRow as never);

    const r = (await deepResearchService.findById('t1', 'r1', false)) as Record<string, unknown>;

    const falha = r.falha as { codigo?: string; mensagem?: string } | undefined;
    expect(falha?.codigo).toBe('chave_recusada');
    expect(falha?.mensagem).toBe(FAILURE_MESSAGES.chave_recusada);
    expect(r).not.toHaveProperty('providerError');
    expect(r).not.toHaveProperty('promptUsed');
    expect(r).not.toHaveProperty('providerResponseId');
    // Multi-tenant: a leitura continua filtrando pelo tenant.
    expect(prismaMock.deepResearch.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'r1', tenantId: 't1' } })
    );
  });

  it('platform admin recebe a falha E o texto cru que já via', async () => {
    prismaMock.deepResearch.findFirst.mockResolvedValue(failedRow as never);

    const r = (await deepResearchService.findById('t1', 'r1', true)) as Record<string, unknown>;

    expect((r.falha as { codigo: string }).codigo).toBe('chave_recusada');
    expect(r.providerError).toBe(ERRO_401_PRODUCAO);
    expect(r.promptUsed).toBe('PROMPT CONFIDENCIAL');
  });

  it('FAILED antiga, com providerError nulo, vira desconhecida', async () => {
    prismaMock.deepResearch.findFirst.mockResolvedValue({
      ...failedRow,
      providerError: null,
    } as never);

    const r = (await deepResearchService.findById('t1', 'r1', false)) as Record<string, unknown>;
    expect((r.falha as { codigo: string }).codigo).toBe('desconhecida');
  });

  it.each(['DRAFT', 'RESEARCHING', 'COMPLETED'])('%s não traz objeto de falha', async (status) => {
    prismaMock.deepResearch.findFirst.mockResolvedValue({ ...failedRow, status } as never);

    const r = (await deepResearchService.findById('t1', 'r1', false)) as Record<string, unknown>;
    expect(r).not.toHaveProperty('falha');
  });

  it('a lista também traz a causa, sem o texto cru', async () => {
    prismaMock.deepResearch.findMany.mockResolvedValue([
      { id: 'r1', title: 'x', status: 'FAILED', providerError: ERRO_401_PRODUCAO },
      { id: 'r2', title: 'y', status: 'COMPLETED', providerError: null },
    ] as never);
    prismaMock.deepResearch.count.mockResolvedValue(2 as never);

    const { items } = await deepResearchService.findAll('t1');
    const [falhou, ok] = items as Array<Record<string, unknown>>;
    expect((falhou!.falha as { codigo: string }).codigo).toBe('chave_recusada');
    expect(falhou).not.toHaveProperty('providerError');
    expect(ok).not.toHaveProperty('falha');
    expect(ok).not.toHaveProperty('providerError');
  });
});
