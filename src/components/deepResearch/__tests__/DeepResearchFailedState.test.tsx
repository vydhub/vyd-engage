// FRG-180 — a tela de uma pesquisa FAILED diz o motivo vindo da API e oferece
// "Tentar de novo" sem abrir o editor. O teste renderiza a PÁGINA real
// (DeepResearchView), com os hooks de dados substituídos — é o caminho que o
// usuário comum vê.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { DeepResearch } from '../../../types/deepResearch';

const FRASE_CHAVE_RECUSADA =
  'O motor de pesquisa recusou a chave de acesso configurada no servidor. Não é problema nos dados que você preencheu. Avise o administrador da plataforma.';
const FRASE_DESCONHECIDA =
  'Não foi possível concluir a pesquisa, e o motivo não foi identificado. Tente de novo; se persistir, avise o administrador da plataforma.';

const { itemRef, updateResearch } = vi.hoisted(() => ({
  itemRef: { current: null as unknown },
  updateResearch: vi.fn(),
}));

vi.mock('../../../hooks/useDeepResearch', () => ({
  useDeepResearchItem: () => ({ data: itemRef.current, isLoading: false }),
  useDeepResearchTemplates: () => ({ data: { items: [] } }),
  useDeepResearchActions: () => ({ updateResearch }),
}));
vi.mock('../../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { isPlatformAdmin: false } }),
}));
vi.mock('../../Header', () => ({ Header: () => null }));
vi.mock('../ResearchEditor', () => ({
  ResearchEditor: ({ open }: { open: boolean }) => (open ? <div>editor aberto</div> : null),
}));

import { DeepResearchView } from '../../../pages/DeepResearchView';

function pesquisaFalhada(extra: Partial<DeepResearch> = {}): DeepResearch {
  return {
    id: 'r1',
    title: 'Mineração Cabaçal',
    status: 'FAILED',
    variables: {},
    createdAt: '2026-11-11T17:15:00.000Z',
    updatedAt: '2026-11-11T17:15:05.000Z',
    template: { id: 'tpl', name: 'Empresa' },
    ...extra,
  };
}

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/app/deep-research/r1']}>
      <Routes>
        <Route path="/app/deep-research/:id" element={<DeepResearchView />} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  updateResearch.mockReset();
});

describe('DeepResearchView — estado FAILED', () => {
  it('chave_recusada: mostra a frase de R1 e não manda revisar os dados', () => {
    itemRef.current = pesquisaFalhada({
      falha: { codigo: 'chave_recusada', mensagem: FRASE_CHAVE_RECUSADA },
    });
    renderPage();

    const tela = document.body.textContent ?? '';
    expect(tela).toContain('Não foi possível concluir');
    expect(tela).not.toContain('Revise');
    expect(tela).toContain(FRASE_CHAVE_RECUSADA);
    expect(screen.getByRole('alert').textContent).toContain(FRASE_CHAVE_RECUSADA);
  });

  it('sem causa na resposta: usa a frase de desconhecida, nunca a antiga', () => {
    itemRef.current = pesquisaFalhada();
    renderPage();

    const tela = document.body.textContent ?? '';
    expect(tela).not.toContain('Revise');
    expect(tela).toContain(FRASE_DESCONHECIDA);
  });

  it('"Tentar de novo" re-solicita a mesma pesquisa sem abrir o editor e trava o duplo clique', async () => {
    itemRef.current = pesquisaFalhada({
      falha: { codigo: 'chave_recusada', mensagem: FRASE_CHAVE_RECUSADA },
    });
    let resolver: () => void = () => {};
    updateResearch.mockImplementation(
      () =>
        new Promise<void>((r) => {
          resolver = r;
        })
    );
    renderPage();

    const botao = screen.getByRole('button', { name: /Tentar de novo/ });
    fireEvent.click(botao);
    expect(updateResearch).toHaveBeenCalledWith('r1', { status: 'RESEARCHING' }, { silent: true });
    // Enquanto a chamada está no ar, a ação fica desabilitada.
    const emAndamento = screen.getByRole('button', { name: /Solicitando/ });
    expect(emAndamento).toBeDisabled();
    fireEvent.click(emAndamento);
    expect(updateResearch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('editor aberto')).not.toBeInTheDocument();

    resolver();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Tentar de novo/ })).not.toBeDisabled()
    );
  });

  it('causa que depende do administrador avisa que tentar de novo vai falhar igual, sem esconder o botão', () => {
    itemRef.current = pesquisaFalhada({
      falha: { codigo: 'chave_recusada', mensagem: FRASE_CHAVE_RECUSADA },
    });
    renderPage();
    expect(screen.getByRole('alert').textContent).toContain(
      'Tentar de novo vai falhar do mesmo jeito até o administrador resolver.'
    );
    expect(screen.getByRole('button', { name: /Tentar de novo/ })).not.toBeDisabled();
  });

  it('causa passageira não leva o aviso de que depende do administrador', () => {
    itemRef.current = pesquisaFalhada({
      falha: { codigo: 'limite_temporario', mensagem: 'O motor atingiu o limite.' },
    });
    renderPage();
    expect(screen.getByRole('alert').textContent).not.toContain('até o administrador resolver');
  });

  it('"Revisar" continua abrindo o editor', () => {
    itemRef.current = pesquisaFalhada({
      falha: { codigo: 'indisponivel', mensagem: 'O motor de pesquisa está indisponível.' },
    });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Revisar/ }));
    expect(screen.getByText('editor aberto')).toBeInTheDocument();
    expect(updateResearch).not.toHaveBeenCalled();
  });
});
