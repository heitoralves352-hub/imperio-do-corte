import { ErroHttp } from '../middleware/erros.js';

// Ajudantes para ler os dados que o site envia.
// As regras de verdade ficam no banco; aqui só convertemos os campos
// e barramos o que está faltando, com mensagens claras.

// Texto obrigatório: tira os espaços das pontas e exige valor
export function textoObrigatorio(valor: unknown, mensagem: string): string {
  const texto = typeof valor === 'string' || typeof valor === 'number' ? String(valor).trim() : '';
  if (!texto) throw new ErroHttp(400, mensagem);
  return texto;
}

// Valor em dinheiro: aceita 35, "35", "35.5" ou "35,50"; devolve com 2 casas
export function dinheiroObrigatorio(valor: unknown, campo: string): number {
  const texto = String(valor ?? '').trim().replace(',', '.');
  const numero = Number(texto);
  if (texto === '' || !Number.isFinite(numero)) {
    throw new ErroHttp(400, `Informe um valor válido para ${campo}.`);
  }
  return Math.round(numero * 100) / 100;
}

// Sim/não opcional: se não vier, usa o valor padrão
export function booleanoOpcional(valor: unknown, padrao: boolean): boolean {
  if (valor === undefined || valor === null) return padrao;
  if (typeof valor !== 'boolean') throw new ErroHttp(400, 'Valor de sim/não inválido.');
  return valor;
}

// Id que vem na URL (/servicos/5). Barra coisas como /servicos/abc
export function idDaRota(valor: unknown, mensagem404: string): number {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) throw new ErroHttp(404, mensagem404);
  return id;
}