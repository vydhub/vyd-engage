import { type NextFunction, type Request, type Response, Router } from 'express';
import { z } from 'zod';
import prisma from '../config/database.js';
import { apiKeyAuth, apiKeyRateLimiter, requireExplicitScope } from '../middleware/apiKeyAuth.js';
import type { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

/**
 * GET /api/v1/clientes?cursor=&limite=&status=
 *
 * Só por chave com o escopo explícito `companies:read`. Lista as empresas não apagadas do
 * tenant da chave. Sem `status`, só cliente ativo ou inativo (prospect não entra); com
 * `status=todos`, todas, prospect inclusive. Devolve só o necessário para outro sistema
 * manter a própria lista de nomes: id, nome (o "Nome da empresa" do cadastro), status.
 *
 * `total` é a quantidade completa do filtro, para quem lê em páginas conferir que não
 * perdeu nenhuma antes de tratar como removido o que não veio.
 */
const router = Router();

const STATUS_DE_CLIENTE = ['CLIENTE_ATIVO', 'INATIVO'] as const;

const consultaSchema = z.object({
  cursor: z.string().uuid().optional(),
  limite: z.coerce.number().int().min(1).max(500).optional(),
  status: z.enum(['todos']).optional(),
});

router.get(
  '/',
  apiKeyAuth,
  apiKeyRateLimiter,
  requireExplicitScope('companies:read'),
  async (req, res, next) => {
    try {
      const consulta = consultaSchema.safeParse(req.query);
      if (!consulta.success) {
        const primeiro = consulta.error.errors[0];
        return res.status(422).json({
          codigo: 'DADOS_INVALIDOS',
          mensagem: primeiro?.message ?? 'Dados inválidos',
          campo: primeiro?.path.join('.') || null,
        });
      }
      const tenantId = req.apiKey!.tenantId;
      const limite = consulta.data.limite ?? 200;
      const where = {
        tenantId,
        deletedAt: null,
        ...(consulta.data.status === 'todos'
          ? {}
          : { clientStatus: { in: [...STATUS_DE_CLIENTE] } }),
      };

      const [total, empresas] = await Promise.all([
        prisma.company.count({ where }),
        prisma.company.findMany({
          where: consulta.data.cursor ? { ...where, id: { gt: consulta.data.cursor } } : where,
          select: { id: true, name: true, clientStatus: true, updatedAt: true },
          orderBy: { id: 'asc' },
          take: limite + 1,
        }),
      ]);

      const pagina = empresas.slice(0, limite);
      const ultimo = pagina[pagina.length - 1];
      res.json({
        itens: pagina.map((e) => ({
          id: e.id,
          nome: e.name,
          status: e.clientStatus,
          atualizado_em: e.updatedAt.toISOString(),
        })),
        total,
        proximo_cursor: empresas.length > limite && ultimo ? ultimo.id : null,
      });
    } catch (erro) {
      next(erro);
    }
  }
);

router.use((erro: AppError, req: Request, res: Response, _next: NextFunction) => {
  const status = erro.statusCode || 500;
  if (status >= 500) {
    logger.error('Erro na rota de clientes', erro, { path: req.path, method: req.method });
  }
  res.status(status).json({
    codigo: erro.code || 'ERRO_INTERNO',
    mensagem: status >= 500 ? 'Erro interno' : erro.message,
  });
});

export default router;
