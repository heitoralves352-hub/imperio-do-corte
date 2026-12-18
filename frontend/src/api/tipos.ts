// Formato dos dados que a API devolve (o mesmo das rotas do backend)

export interface Usuario {
  id: number;
  nome: string;
  email: string;
}

export interface Barbearia {
  id: number;
  nome: string;
  corPrimaria: string;
  logoUrl: string | null;
  horaInicio: number;
  horaFim: number;
}

export interface RespostaLogin {
  token: string;
  usuario: Usuario;
  barbearia: Barbearia;
}

export interface Servico {
  id: number;
  nome: string;
  preco: number;
  ativo: boolean;
}

export type StatusAgendamento = 'AGENDADO' | 'CONCLUIDO';
export type FormaPagamento = 'DINHEIRO' | 'PIX' | 'DEBITO' | 'CREDITO';

export interface ServicoDoAgendamento {
  servicoId: number;
  nome: string;
  precoCobrado: number;
}

export interface Agendamento {
  id: number;
  data: string;   // "2026-12-15"
  hora: string;   // "14:00"
  clienteNome: string;
  status: StatusAgendamento;
  formaPagamento: FormaPagamento | null;
  observacao: string | null;
  concluidoEm: string | null;
  servicos: ServicoDoAgendamento[];
  valorTotal: number;
}

// Resposta de GET /api/financas
export interface Financas {
  periodo: { inicio: string; fim: string };
  resumo: { totalFaturado: number; atendimentos: number; ticketMedio: number };
  porFormaPagamento: { formaPagamento: FormaPagamento; atendimentos: number; total: number; percentual: number }[];
  porServico: { servico: string; vezes: number; total: number }[];
  porDia: { data: string; atendimentos: number; total: number }[];
}