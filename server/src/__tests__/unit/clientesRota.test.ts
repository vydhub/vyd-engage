import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { mockDeep, mockReset, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';

vi.mock('../../utils/logger.js', () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));
vi.mock('../../config/database.js', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}));

let escopos: string[] = [];
vi.mock('../../middleware/apiKeyAuth.js', async (original) => {
  const real = await original<typeof import('../../middleware/apiKeyAuth.js')>();
  return {
    ...real,
    apiKeyAuth: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
      req.apiKey = { id: 'k1', tenantId: 'tenant-k2', scopes: escopos, userId: null };
      next();
    },
    apiKeyRateLimiter: (_q: express.Request, _s: express.Response, next: express.NextFunction) =>
      next(),
  };
});

import prisma from '../../config/database.js';
import { API_SCOPES } from '../../middleware/apiKeyAuth.js';
import clientesRoutes from '../../routes/clientes.js';

const prismaMock = prisma as unknown as DeepMockProxy<PrismaClient>;
const app = express().use('/api/v1/clientes', clientesRoutes);
const ID1 = '11111111-1111-4111-8111-111111111111';
const ID2 = '22222222-2222-4222-8222-222222222222';
const chamadas = () =>
  (prismaMock.company.findMany as unknown as Mock).mock.calls as Array<[{ where: unknown }]>;
const empresa = (
  id: string,
  name: string,
  clientStatus: 'PROSPECT' | 'CLIENTE_ATIVO' | 'INATIVO'
) => ({
  id,
  name,
  clientStatus,
  updatedAt: new Date('2026-12-01T10:00:00Z'),
});

describe('GET /api/v1/clientes', () => {
  beforeEach(() => {
    mockReset(prismaMock);
    escopos = ['companies:read'];
  });

  it('o escopo existe na lista de escopos', () => {
    expect(API_SCOPES).toContain('companies:read');
  });

  it('chave sem o escopo recebe 403, inclusive a legada de escopos vazios', async () => {
    escopos = [];
    const res = await request(app).get('/api/v1/clientes');
    expect(res.status).toBe(403);
    expect(prismaMock.company.findMany).not.toHaveBeenCalled();
  });

  it('lista só do tenant da chave, ativos e inativos, sem apagados', async () => {
    prismaMock.company.count.mockResolvedValue(2);
    prismaMock.company.findMany.mockResolvedValue([
      empresa(ID1, 'ALFA S.A.', 'CLIENTE_ATIVO'),
      empresa(ID2, 'BETA LTDA', 'INATIVO'),
    ] as never);
    const res = await request(app).get('/api/v1/clientes');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      itens: [
        {
          id: ID1,
          nome: 'ALFA S.A.',
          status: 'CLIENTE_ATIVO',
          atualizado_em: '2026-12-01T10:00:00.000Z',
        },
        {
          id: ID2,
          nome: 'BETA LTDA',
          status: 'INATIVO',
          atualizado_em: '2026-12-01T10:00:00.000Z',
        },
      ],
      total: 2,
      proximo_cursor: null,
    });
    const where = chamadas()[0][0].where;
    expect(where).toEqual({
      tenantId: 'tenant-k2',
      deletedAt: null,
      clientStatus: { in: ['CLIENTE_ATIVO', 'INATIVO'] },
    });
  });

  it('pagina: devolve o cursor quando há mais e usa o cursor na página seguinte', async () => {
    prismaMock.company.count.mockResolvedValue(2);
    prismaMock.company.findMany.mockResolvedValueOnce([
      empresa(ID1, 'ALFA', 'CLIENTE_ATIVO'),
      empresa(ID2, 'BETA', 'CLIENTE_ATIVO'),
    ] as never);
    const p1 = await request(app).get('/api/v1/clientes?limite=1');
    expect(p1.body.itens).toHaveLength(1);
    expect(p1.body.proximo_cursor).toBe(ID1);
    expect(p1.body.total).toBe(2);

    prismaMock.company.findMany.mockResolvedValueOnce([
      empresa(ID2, 'BETA', 'CLIENTE_ATIVO'),
    ] as never);
    const p2 = await request(app).get(`/api/v1/clientes?limite=1&cursor=${ID1}`);
    expect(p2.body.proximo_cursor).toBeNull();
    expect(chamadas()[1][0].where).toMatchObject({ id: { gt: ID1 } });
  });

  it('com status=todos traz todas as empresas não apagadas, prospect inclusive', async () => {
    prismaMock.company.count.mockResolvedValue(2);
    prismaMock.company.findMany.mockResolvedValue([
      empresa(ID1, 'ALFA', 'PROSPECT'),
      empresa(ID2, 'BETA', 'CLIENTE_ATIVO'),
    ] as never);
    const res = await request(app).get('/api/v1/clientes?status=todos');
    expect(res.status).toBe(200);
    expect(res.body.itens.map((i: { status: string }) => i.status)).toEqual([
      'PROSPECT',
      'CLIENTE_ATIVO',
    ]);
    expect(res.body.total).toBe(2);
    const where = { tenantId: 'tenant-k2', deletedAt: null };
    expect(chamadas()[0][0].where).toEqual(where);
    expect(prismaMock.company.count).toHaveBeenCalledWith({ where });
  });

  it('com status=todos o cursor continua valendo', async () => {
    prismaMock.company.count.mockResolvedValue(2);
    prismaMock.company.findMany.mockResolvedValue([empresa(ID2, 'BETA', 'PROSPECT')] as never);
    const res = await request(app).get(`/api/v1/clientes?status=todos&limite=1&cursor=${ID1}`);
    expect(res.status).toBe(200);
    expect(chamadas()[0][0].where).toEqual({
      tenantId: 'tenant-k2',
      deletedAt: null,
      id: { gt: ID1 },
    });
  });

  it('recusa cursor, limite e status inválidos com 422', async () => {
    expect((await request(app).get('/api/v1/clientes?cursor=abc')).status).toBe(422);
    expect((await request(app).get('/api/v1/clientes?limite=9999')).status).toBe(422);
    const status = await request(app).get('/api/v1/clientes?status=PROSPECT');
    expect(status.status).toBe(422);
    expect(status.body.campo).toBe('status');
    expect(prismaMock.company.findMany).not.toHaveBeenCalled();
  });
});
