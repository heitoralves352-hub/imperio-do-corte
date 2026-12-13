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


// Texto opcional: vazio vira null
export function textoOpcional(valor: unknown): string | null {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  return texto || null;
}

// Data no formato AAAA-MM-DD (ex.: 2026-12-15), e que exista no calendário
export function dataObrigatoria(valor: unknown, campo = 'a data'): string {
  const texto = String(valor ?? '').trim();
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (partes) {
    const [ano, mes, dia] = partes.slice(1).map(Number);
    const data = new Date(Date.UTC(ano, mes - 1, dia));
    if (data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia) {
      return texto;
    }
  }
  throw new ErroHttp(400, `Informe ${campo} no formato AAAA-MM-DD.`);
}

// Hora cheia: aceita 9, "9", "09:00" ou "9:00"; devolve o número da hora (9)
export function horaObrigatoria(valor: unknown): number {
  const partes = /^(\d{1,2})(?::00)?$/.exec(String(valor ?? '').trim());
  const hora = partes ? Number(partes[1]) : NaN;
  if (!Number.isInteger(hora) || hora < 0 || hora > 23) {
    throw new ErroHttp(400, 'Informe a hora em hora cheia, como 9:00 ou 14:00.');
  }
  return hora;
}

// Lista de ids (ex.: [1, 2]). Remove repetidos. Pode ser vazia.
export function listaDeIds(valor: unknown, campo: string): number[] {
  if (valor === undefined || valor === null) return [];
  if (!Array.isArray(valor)) throw new ErroHttp(400, `O campo ${campo} deve ser uma lista.`);
  const ids = valor.map(Number);
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new ErroHttp(400, `O campo ${campo} tem um valor inválido.`);
  }
  return [...new Set(ids)];
}