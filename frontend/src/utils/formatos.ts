import type { FormaPagamento } from '../api/tipos';

// ---------------------------------------------------------------------
// Datas: sempre como texto "AAAA-MM-DD", no horário do celular.
// (toISOString() usa o horário de Londres e à noite daria o dia seguinte)
// ---------------------------------------------------------------------
const doisDigitos = (n: number) => String(n).padStart(2, '0');

export function paraTextoData(data: Date): string {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

export function hoje(): string {
  return paraTextoData(new Date());
}

// "2026-12-15" -> Date ao meio-dia (meio-dia evita qualquer problema de fuso)
export function paraDate(texto: string): Date {
  const [ano, mes, dia] = texto.split('-').map(Number);
  return new Date(ano, mes - 1, dia, 12);
}

export function somarDias(texto: string, dias: number): string {
  const data = paraDate(texto);
  data.setDate(data.getDate() + dias);
  return paraTextoData(data);
}

export function dataValida(texto: string | null): texto is string {
  return !!texto && /^\d{4}-\d{2}-\d{2}$/.test(texto) && paraTextoData(paraDate(texto)) === texto;
}

// Endereço da agenda de um dia (hoje fica só "/")
export function enderecoDaAgenda(data: string): string {
  return data === hoje() ? '/' : `/?data=${data}`;
}

// "Terça, 15 de dezembro"
export function dataPorExtenso(texto: string): string {
  const frase = paraDate(texto).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const semFeira = frase.replace('-feira', '');
  return semFeira.charAt(0).toUpperCase() + semFeira.slice(1);
}

// "Ter, 15/12"
export function dataCurta(texto: string): string {
  const data = paraDate(texto);
  const dia = data.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  return `${dia.charAt(0).toUpperCase() + dia.slice(1)}, ${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}`;
}

// 9 -> "09:00"
export function horaTexto(hora: number): string {
  return `${doisDigitos(hora)}:00`;
}

// "09:00" -> 9
export function horaNumero(texto: string): number {
  return Number(texto.slice(0, 2));
}

// O horário já começou? (para mostrar o botão Concluir)
export function horarioJaComecou(data: string, hora: string): boolean {
  const agora = new Date();
  const inicio = paraDate(data);
  inicio.setHours(horaNumero(hora), 0, 0, 0);
  return agora >= inicio;
}

// ---------------------------------------------------------------------
// Dinheiro
// ---------------------------------------------------------------------
const formatoReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function reais(valor: number): string {
  return formatoReal.format(valor);
}

// O que o barbeiro digita ("35", "35,50", "R$ 35,5") -> número, ou null se inválido
export function lerValor(texto: string): number | null {
  const limpo = texto.replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.');
  if (limpo === '') return null;
  const numero = Number(limpo);
  return Number.isFinite(numero) && numero >= 0 ? Math.round(numero * 100) / 100 : null;
}

// 35 -> "35,00" (para preencher o campo de preço)
export function valorParaCampo(valor: number): string {
  return valor.toFixed(2).replace('.', ',');
}

// ---------------------------------------------------------------------
// Formas de pagamento
// ---------------------------------------------------------------------
export const FORMAS_PAGAMENTO: { valor: FormaPagamento; rotulo: string }[] = [
  { valor: 'DINHEIRO', rotulo: 'Dinheiro' },
  { valor: 'PIX', rotulo: 'Pix' },
  { valor: 'DEBITO', rotulo: 'Débito' },
  { valor: 'CREDITO', rotulo: 'Crédito' },
];

export function nomePagamento(forma: FormaPagamento | null): string {
  return FORMAS_PAGAMENTO.find((f) => f.valor === forma)?.rotulo ?? '';
}