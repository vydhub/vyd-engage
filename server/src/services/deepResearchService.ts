import prisma from '../config/database.js';
import { DeepResearchStatus } from '@prisma/client';
import { createError } from '../middleware/errorHandler.js';
import { sanitizeMarkdown } from './deepResearch/sanitizeMarkdown.js';
import { deepResearchTemplateService } from './deepResearch/templateService.js';
import { buildPrompt } from './deepResearch/promptUtils.js';
import { buildExperienceContext } from './deepResearch/experienceContext.js';
import { getProvider } from './deepResearch/deepResearchProvider.js';
import { avaliarCompletude } from './deepResearch/completeness.js';
import { continuarRelatorio } from './deepResearch/continueReport.js';
import { classifyProviderError, type ResearchFailure } from './deepResearch/failureCause.js';
import type { ResearchSource } from './deepResearch/providers/types.js';
import { logger } from '../utils/logger.js';

// Chave reservada em `variables` para o texto livre de enriquecimento do
// usuário — anexado ao prompt como contexto adicional, sem ser um placeholder.
export const CONTEXT_KEY = 'Contexto adicional';

/**
 * Pesquisas com run SÍNCRONO em andamento neste processo. O poller não as trata
 * como travadas — um run vivo (chamada inicial + continuações) passa fácil dos
 * minutos de uma janela fixa. Se o processo morrer, o id some com ele e a
 * limpeza do poller volta a valer: exatamente a semântica certa para restart.
 */
export const inFlightSyncRuns = new Set<string>();

/**
 * Identifica O run cujo resultado está sendo aplicado. Gravar condicionado ao
 * token evita que um run antigo (de antes de o usuário re-solicitar) sobrescreva
 * o prompt novo, e evita derrubar uma pesquisa que já mudou de estado.
 */
export interface RunToken {
  requestedAt?: Date;
  providerResponseId?: string;
}

export interface CreateDeepResearchData {
  title: string;
  templateId?: string;
  variables?: Record<string, string>;
  status?: DeepResearchStatus;
  /** Empresa do CRM a que a pesquisa (de Empresa) se refere. */
  companyId?: string | null;
}

export interface UpdateDeepResearchData {
  title?: string;
  variables?: Record<string, string>;
  status?: DeepResearchStatus;
  reportMarkdown?: string;
  companyId?: string | null;
}

async function assertCompanyInTenant(tenantId: string, companyId: string) {
  const c = await prisma.company.findFirst({
    where: { id: companyId, tenantId, deletedAt: null },
    select: { id: true },
  });
  if (!c) throw createError('Empresa não encontrada.', 400, 'COMPANY_NOT_FOUND');
}

const companyRef = { select: { id: true, name: true } } as const;

/**
 * Remove o prompt montado (`promptUsed`) da resposta quando o solicitante não é
 * platform admin — o prompt é IP da plataforma e nunca chega ao usuário final.
 *
 * Pesquisa FAILED leva `falha` ({ codigo, mensagem }) para TODO usuário do
 * tenant (FRG-180): a causa derivada do `providerError` em linguagem comum. O
 * texto cru do provedor continua só para o platform admin.
 */
function toClientResearch<
  T extends {
    status?: DeepResearchStatus | string;
    promptUsed?: string;
    providerResponseId?: string | null;
    providerError?: string | null;
  },
>(research: T, includePrompt: boolean) {
  const falha: ResearchFailure | undefined =
    research.status === DeepResearchStatus.FAILED
      ? classifyProviderError(research.providerError)
      : undefined;
  const withFailure = falha ? { ...research, falha } : research;
  if (includePrompt) return withFailure;
  // Usuário comum não recebe o prompt nem detalhes técnicos do provider.
  const {
    promptUsed: _p,
    providerResponseId: _r,
    providerError: _e,
    ...rest
  } = withFailure;
  return rest;
}

/** Monta o prompt final (server-side) a partir do template e dos valores. */
async function buildPromptForResearch(
  tenantId: string,
  templateId: string | null | undefined,
  variables: Record<string, string> | undefined
): Promise<string> {
  if (!templateId) return '';
  const tpl = await deepResearchTemplateService.getRaw(tenantId, templateId);
  const vars = variables || {};

  // Acervo do tenant relacionado ao que foi preenchido (segmento + região,
  // empresa + setor…) — o contexto livre fica de fora da consulta. Falha aqui
  // não pode impedir a pesquisa: segue sem o bloco.
  const consulta = Object.entries(vars)
    .filter(([k, v]) => k !== CONTEXT_KEY && typeof v === 'string' && v.trim())
    .map(([, v]) => v.trim())
    .join(' ');
  const experiencias = consulta
    ? await buildExperienceContext(tenantId, consulta).catch((err: unknown) => {
        logger.warn('Deep Research — bloco de experiências indisponível', err as Error);
        return null;
      })
    : null;

  return buildPrompt(tpl.promptBody, vars, vars[CONTEXT_KEY], experiencias ?? undefined);
}

export const deepResearchService = {
  async create(
    tenantId: string,
    createdById: string | undefined,
    data: CreateDeepResearchData,
    includePrompt = false
  ) {
    if (data.companyId) await assertCompanyInTenant(tenantId, data.companyId);
    const promptUsed = await buildPromptForResearch(tenantId, data.templateId, data.variables);
    const research = await prisma.deepResearch.create({
      data: {
        tenantId,
        createdById: createdById || null,
        title: data.title,
        templateId: data.templateId || null,
        companyId: data.companyId || null,
        promptUsed,
        variables: data.variables || {},
        status: data.status || DeepResearchStatus.DRAFT,
      },
    });

    if (research.status === DeepResearchStatus.RESEARCHING) {
      void this.maybeTrigger(tenantId, research.id);
    }

    return this.findById(tenantId, research.id, includePrompt);
  },

  async findById(tenantId: string, id: string, includePrompt = false) {
    const research = await prisma.deepResearch.findFirst({
      where: { id, tenantId },
      include: { template: { select: { id: true, name: true } }, company: companyRef },
    });
    if (!research) {
      throw createError('Deep research not found', 404, 'DEEP_RESEARCH_NOT_FOUND');
    }
    return toClientResearch(research, includePrompt);
  },

  async findAll(
    tenantId: string,
    filters?: {
      status?: DeepResearchStatus;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const page = filters?.page || 1;
    const limit = filters?.limit || 50;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (filters?.status) where.status = filters.status;
    if (filters?.search) {
      where.title = { contains: filters.search, mode: 'insensitive' };
    }

    // A lista nunca traz promptUsed nem o promptBody do template.
    const [items, total] = await Promise.all([
      prisma.deepResearch.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          status: true,
          templateId: true,
          companyId: true,
          createdById: true,
          createdAt: true,
          updatedAt: true,
          template: { select: { id: true, name: true } },
          company: companyRef,
          // Só para derivar `falha` (FRG-180); o texto cru não sai na lista.
          providerError: true,
        },
      }),
      prisma.deepResearch.count({ where }),
    ]);

    return {
      items: items.map((item) => toClientResearch(item, false)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },

  async update(tenantId: string, id: string, data: UpdateDeepResearchData, includePrompt = false) {
    const current = await prisma.deepResearch.findFirst({
      where: { id, tenantId },
      select: { id: true, templateId: true },
    });
    if (!current) {
      throw createError('Deep research not found', 404, 'DEEP_RESEARCH_NOT_FOUND');
    }

    const updateData: any = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.companyId !== undefined) {
      if (data.companyId) await assertCompanyInTenant(tenantId, data.companyId);
      updateData.companyId = data.companyId;
    }

    // Re-solicitar limpa o disparo anterior, permitindo nova tentativa (ex.: após
    // uma falha) — o maybeTrigger volta a disparar pois não há mais responseId.
    if (data.status === DeepResearchStatus.RESEARCHING) {
      updateData.providerResponseId = null;
      updateData.providerError = null;
    }
    if (data.variables !== undefined) {
      updateData.variables = data.variables;
      // Re-monta o prompt (server-side) com os novos valores.
      updateData.promptUsed = await buildPromptForResearch(
        tenantId,
        current.templateId,
        data.variables
      );
    }

    // Recebimento do resultado (apenas platform admin chega aqui — gate na rota).
    if (data.reportMarkdown !== undefined) {
      const { markdown, sources } = sanitizeMarkdown(data.reportMarkdown);
      updateData.reportMarkdown = markdown;
      updateData.reportMeta = {
        sources,
        charCount: markdown.length,
        generatedAt: new Date().toISOString(),
      };
      if (markdown.trim() && data.status === undefined) {
        updateData.status = DeepResearchStatus.COMPLETED;
      }
    }

    await prisma.deepResearch.update({ where: { id }, data: updateData });

    if (updateData.status === DeepResearchStatus.RESEARCHING) {
      void this.maybeTrigger(tenantId, id);
    }

    return this.findById(tenantId, id, includePrompt);
  },

  /**
   * Dispara a OpenAI Deep Research API (background) quando habilitada. Idempotente:
   * só dispara se a pesquisa está RESEARCHING, tem prompt e ainda não tem response.
   * Fire-and-forget — falhas marcam a pesquisa como FAILED.
   */
  async maybeTrigger(tenantId: string, id: string) {
    const provider = getProvider();
    if (!provider) {
      // API ligada mas sem provider utilizável (ex.: falta a chave no servidor) →
      // não deixa a pesquisa presa em "Pesquisando": marca FAILED com mensagem
      // clara, permitindo re-solicitar. Se a API está desligada (fluxo manual do
      // admin), não mexe no status — RESEARCHING aguarda o processamento manual.
      if (process.env.ENABLE_DEEP_RESEARCH_API === 'true') {
        await prisma.deepResearch
          .updateMany({
            where: { id, tenantId, status: DeepResearchStatus.RESEARCHING },
            data: {
              status: DeepResearchStatus.FAILED,
              providerError:
                'Motor de pesquisa não configurado no servidor (verifique a chave do provedor, ex.: OPENROUTER_API_KEY).',
            },
          })
          .catch(() => {});
      }
      return;
    }
    try {
      const r = await prisma.deepResearch.findFirst({
        where: { id, tenantId },
        select: { id: true, status: true, promptUsed: true, providerResponseId: true },
      });
      if (!r || r.status !== DeepResearchStatus.RESEARCHING) return;
      if (r.providerResponseId || !r.promptUsed?.trim()) return;

      if (provider.isAsync) {
        // Dispara em background; o poller acompanha via providerResponseId.
        const jobId = await provider.start!(r.promptUsed);
        await prisma.deepResearch.update({
          where: { id },
          data: { providerResponseId: jobId, requestedAt: new Date(), providerError: null },
        });
      } else {
        // Síncrono (streaming): marca requestedAt — que vira o token deste run —
        // e processa em background, registrado como in-flight até o fim.
        const requestedAt = new Date();
        await prisma.deepResearch.update({
          where: { id },
          data: { requestedAt, providerError: null },
        });
        const token: RunToken = { requestedAt };
        inFlightSyncRuns.add(id);
        provider.run!(r.promptUsed)
          .then((result) => this.applyProviderResult(id, result, token))
          .catch((err) =>
            this.applyProviderResult(
              id,
              { failed: true, error: String(err?.message || err) },
              token
            )
          )
          .finally(() => inFlightSyncRuns.delete(id));
      }
    } catch (err: any) {
      logger.error('Falha ao iniciar Deep Research', err);
      await prisma.deepResearch
        .update({
          where: { id },
          data: { status: DeepResearchStatus.FAILED, providerError: String(err?.message || err) },
        })
        .catch(() => {});
    }
  },

  /** Aplica o resultado vindo do provider (markdown concluído ou falha). */
  async applyProviderResult(
    id: string,
    result: {
      /**
       * Status do provedor (ProviderResult). O caminho síncrono repassa o
       * resultado do run() direto, então `status: 'failed'` TEM que ser
       * respeitado aqui — não só o `failed: true` do caminho de exceção.
       */
      status?: 'pending' | 'completed' | 'failed';
      markdown?: string;
      sources?: string[];
      searchResults?: ResearchSource[];
      failed?: boolean;
      error?: string;
      /** Provedor parou por limite de saída — o texto está cortado. */
      truncated?: boolean;
      finishReason?: string;
    },
    token: RunToken = {}
  ) {
    // Só derruba quem ainda está RESEARCHING e pertence a ESTE run: uma falha
    // tardia de um run antigo não pode apagar um resultado já publicado.
    const marcarFalha = (providerError: string) =>
      prisma.deepResearch.updateMany({
        where: { id, status: DeepResearchStatus.RESEARCHING, ...token },
        data: { status: DeepResearchStatus.FAILED, providerError },
      });

    // Incidente 08/10/2026: créditos do OpenRouter esgotados → `status: 'failed'`
    // com "OpenRouter 402" em 0,3 s. Só `failed` era checado: o erro sumia, rodava
    // uma continuação inútil e um relatório VAZIO era publicado como COMPLETED.
    if (result.failed || result.status === 'failed') {
      logger.warn('Deep Research — provedor falhou', { id, error: result.error });
      await marcarFalha(result.error || 'Falha ao gerar a pesquisa.');
      return;
    }
    const cleaned = sanitizeMarkdown(result.markdown || '');

    // Defesa em profundidade: sem conteúdo nenhum não há relatório — FAILED com
    // motivo claro (permite re-solicitar), nunca um "Concluída" vazio.
    if (!cleaned.markdown.trim()) {
      logger.warn('Deep Research — provedor respondeu sem conteúdo', { id });
      await marcarFalha('O motor de pesquisa respondeu sem conteúdo. Tente novamente.');
      return;
    }
    const sources = result.sources?.length ? result.sources : cleaned.sources;

    // O `finish_reason` do provedor NÃO basta: num teste real o motor entregou 8
    // dos 10 capítulos pedidos, cortado no meio da frase, e mesmo assim reportou
    // `stop`. Conferimos a cobertura contra o outline do prompt.
    const atual = await prisma.deepResearch.findUnique({
      where: { id },
      select: { promptUsed: true },
    });
    const promptOriginal = atual?.promptUsed || '';
    let markdownFinal = cleaned.markdown;
    let searchResultsFinal = result.searchResults || [];
    let sourcesFinal = sources;
    let completude = avaliarCompletude(promptOriginal, markdownFinal);
    let continuacoes = 0;

    // Incompleto → tenta COMPLETAR antes de gravar, pedindo ao motor apenas as
    // seções que faltam. Só quando há prompt para comparar (sem outline não há
    // o que cobrar) e provider síncrono disponível.
    const provider = getProvider();
    if (completude.incompleto && promptOriginal.trim() && provider) {
      const cont = await continuarRelatorio(
        provider,
        promptOriginal,
        markdownFinal,
        searchResultsFinal,
        sourcesFinal
      );
      if (cont.continuacoes > 0) {
        const limpo = sanitizeMarkdown(cont.markdown);
        markdownFinal = limpo.markdown;
        searchResultsFinal = cont.searchResults;
        sourcesFinal = cont.sources.length ? cont.sources : limpo.sources;
        completude = avaliarCompletude(promptOriginal, markdownFinal);
        continuacoes = cont.continuacoes;
        logger.info('Deep Research — continuação aplicada', {
          id,
          continuacoes,
          charsAntes: cleaned.markdown.length,
          charsDepois: markdownFinal.length,
          aindaFaltando: completude.faltando,
        });
      }
    }

    const incompleto = completude.incompleto;
    if (incompleto) {
      logger.warn('Deep Research INCOMPLETO (após continuação)', {
        id,
        truncadoPeloProvedor: result.truncated === true,
        finishReason: result.finishReason,
        secoesFaltando: completude.faltando,
        fraseIncompleta: completude.fraseIncompleta,
        continuacoes,
      });
    }
    const gravado = await prisma.deepResearch.updateMany({
      where: { id, ...token },
      data: {
        reportMarkdown: markdownFinal,
        reportMeta: {
          sources: sourcesFinal,
          searchResults: searchResultsFinal,
          charCount: markdownFinal.length,
          generatedAt: new Date().toISOString(),
          // Relatório cortado. Fica no meta (e não em providerError) porque NÃO é
          // falha: o conteúdo recebido é válido — só está incompleto, e a tela
          // avisa em vez de fingir que está pronto.
          //
          // `truncated` é a UNIÃO de duas evidências: o provedor admitir o corte
          // (finish_reason=length) OU a cobertura do outline denunciar. A segunda
          // é a que pega o caso real, em que o provedor diz `stop` e ainda assim
          // faltam capítulos.
          truncated: incompleto,
          ...(result.finishReason ? { finishReason: result.finishReason } : {}),
          ...(completude.faltando.length
            ? { missingSections: completude.faltando }
            : {}),
          ...(continuacoes > 0 ? { continuations: continuacoes } : {}),
        } as any,
        status: DeepResearchStatus.COMPLETED,
        providerError: null,
      },
    });
    // Sem token válido = resultado órfão (pesquisa re-solicitada ou alterada
    // durante o run): descartado. Com token válido, grava mesmo que o poller
    // tenha marcado FAILED por tempo — o conteúdo pago resgata a pesquisa.
    if (gravado.count === 0) {
      logger.warn('Deep Research — resultado órfão descartado (token do run não confere)', { id });
    }
  },

  async delete(tenantId: string, id: string) {
    const existing = await prisma.deepResearch.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw createError('Deep research not found', 404, 'DEEP_RESEARCH_NOT_FOUND');
    }
    await prisma.deepResearch.delete({ where: { id } });
  },
};
