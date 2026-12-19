import type { jsPDF as JsPDF } from 'jspdf';
import type { CellHookData } from 'jspdf-autotable';
import type { Agendamento, Financas } from '../api/tipos';
import { dataCurta, hoje, horaTexto, nomePagamento, periodoDaSemana, reais, somarDias } from './formatos';

// =====================================================================
// PDF montado pelo próprio app (usado no celular, onde o "imprimir" do
// navegador nem sempre funciona). No computador continua o window.print().
// =====================================================================

// Celular ou tablet = tela de toque como principal forma de usar
export function ehCelular(): boolean {
  return window.matchMedia('(pointer: coarse)').matches;
}

// ---------------------------------------------------------------------
// A biblioteca de PDF é grande, então só é baixada quando precisa
// (import dinâmico). Ela fica guardada aqui depois da primeira vez.
// ---------------------------------------------------------------------
type Bibliotecas = {
  jsPDF: typeof import('jspdf').jsPDF;
  autoTable: typeof import('jspdf-autotable').default;
};
let carregadas: Bibliotecas | null = null;

export async function carregarPdf(): Promise<Bibliotecas> {
  if (!carregadas) {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
    carregadas = { jsPDF, autoTable };
  }
  return carregadas;
}

// As telas chamam ao abrir, para a biblioteca já estar pronta quando o
// barbeiro tocar no botão (o celular só deixa abrir o Compartilhar logo
// depois do toque; se demorar baixando, ele recusa).
export function prepararPdf() {
  if (ehCelular()) carregarPdf().catch(() => {});
}

// O PDF usa a fonte Helvetica, que tem acentos mas não o espaço especial
// que o formato de dinheiro usa ("R$ 35,00"); troca por espaço normal.
const dinheiro = (valor: number) => reais(valor).replace(/\s/g, ' ');

const DOURADO: [number, number, number] = [150, 118, 20];
const CINZA_CLARO: [number, number, number] = [235, 235, 235];

// Cabeçalho comum: NOME DA BARBEARIA ............ subtítulo
function cabecalho(doc: JsPDF, nomeBarbearia: string, subtitulo: string) {
  const largura = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(0);
  doc.text(nomeBarbearia.toUpperCase(), 10, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(subtitulo, largura - 10, 14, { align: 'right' });
  doc.setDrawColor(...DOURADO);
  doc.setLineWidth(0.6);
  doc.line(10, 17, largura - 10, 17);
}

function rodape(doc: JsPDF, texto: string) {
  const altura = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text(`${texto} · Gerado em ${dataCurta(hoje())}`, 10, altura - 6);
}

// ---------------------------------------------------------------------
// Semana: A4 deitado, dias nas colunas e horários nas linhas
// ---------------------------------------------------------------------
export async function pdfDaSemana(opcoes: {
  nomeBarbearia: string;
  inicio: string; // segunda-feira
  horaInicio: number;
  horaFim: number;
  agendamentos: Agendamento[];
}): Promise<File> {
  const { jsPDF, autoTable } = await carregarPdf();
  const { nomeBarbearia, inicio, horaInicio, horaFim, agendamentos } = opcoes;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  const dias = [0, 1, 2, 3, 4, 5, 6].map((n) => somarDias(inicio, n));
  const celula = new Map(agendamentos.map((a) => [`${a.data} ${a.hora}`, a]));
  const ano = inicio.slice(0, 4);

  cabecalho(doc, nomeBarbearia, `Agenda da semana · ${periodoDaSemana(inicio)} de ${ano}`);

  const linhas: string[][] = [];
  for (let h = horaInicio; h < horaFim; h++) {
    const hora = horaTexto(h);
    linhas.push([
      hora,
      ...dias.map((dia) => {
        const a = celula.get(`${dia} ${hora}`);
        if (!a) return '';
        const servicos = a.servicos.map((s) => s.nome).join(' + ');
        return servicos ? `${a.clienteNome}\n${servicos}` : a.clienteNome;
      }),
    ]);
  }

  autoTable(doc, {
    startY: 21,
    margin: { left: 10, right: 10 },
    head: [['Hora', ...dias.map(dataCurta)]],
    body: linhas,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.2, minCellHeight: 10.5, valign: 'top', overflow: 'linebreak', lineColor: 150, lineWidth: 0.2, textColor: 0 },
    headStyles: { fillColor: CINZA_CLARO, textColor: 0, fontStyle: 'bold', fontSize: 9 },
    columnStyles: { 0: { cellWidth: 13, fontStyle: 'bold', fillColor: CINZA_CLARO } },
    // Atendimento concluído: fundo cinza (o "✓" não existe na fonte do PDF)
    didParseCell: (dados) => {
      if (dados.section !== 'body' || dados.column.index === 0) return;
      const dia = dias[dados.column.index - 1];
      const a = celula.get(`${dia} ${linhas[dados.row.index][0]}`);
      if (a?.status === 'CONCLUIDO') dados.cell.styles.fillColor = [225, 225, 225];
      if (a) dados.cell.styles.fontStyle = 'bold';
    },
  });

  rodape(doc, 'Fundo cinza = atendimento concluído');
  return new File([doc.output('blob')], `agenda-semana-${inicio}.pdf`, { type: 'application/pdf' });
}

// ---------------------------------------------------------------------
// Finanças: A4 em pé, resumo e tabelas por pagamento, serviço e dia
// ---------------------------------------------------------------------
export async function pdfDasFinancas(opcoes: {
  nomeBarbearia: string;
  titulo: string;      // "Dezembro de 2026", "14 a 20 de dezembro"...
  rotuloTotal: string; // "Faturado em dezembro"...
  nomeArquivo: string; // sem ".pdf"
  dados: Financas;
}): Promise<File> {
  const { jsPDF, autoTable } = await carregarPdf();
  const { nomeBarbearia, titulo, rotuloTotal, nomeArquivo, dados } = opcoes;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const largura = doc.internal.pageSize.getWidth();

  cabecalho(doc, nomeBarbearia, `Finanças · ${titulo}`);

  // Resumo em destaque
  doc.setTextColor(90);
  doc.setFontSize(10);
  doc.text(rotuloTotal, 10, 27);
  doc.setTextColor(0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text(dinheiro(dados.resumo.totalFaturado), 10, 37);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text('Atendimentos', largura / 2, 27);
  doc.text('Ticket médio', largura / 2 + 45, 27);
  doc.setTextColor(0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(String(dados.resumo.atendimentos), largura / 2, 35);
  doc.text(dinheiro(dados.resumo.ticketMedio), largura / 2 + 45, 35);

  // Cada tabela começa logo abaixo da anterior
  let y = 46;
  const estilo = {
    margin: { left: 10, right: 10 },
    theme: 'striped' as const,
    styles: { font: 'helvetica', fontSize: 10, cellPadding: 2, textColor: 0 },
    headStyles: { fillColor: CINZA_CLARO, textColor: 0, fontStyle: 'bold' as const },
    // 1ª coluna (nome) larga; as de números à direita, no título e nos valores
    columnStyles: { 0: { cellWidth: 75 } },
    didParseCell: (celula: CellHookData) => {
      if (celula.column.index > 0) celula.cell.styles.halign = 'right';
    },
  };
  const tabela = (tituloTabela: string, cabecalhos: string[], corpo: string[][]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(0);
    doc.text(tituloTabela, 10, y);
    autoTable(doc, { ...estilo, startY: y + 2, head: [cabecalhos], body: corpo });
    // lastAutoTable é preenchido pelo plugin depois de cada tabela
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  };

  if (dados.resumo.atendimentos === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text('Nenhum atendimento concluído neste período.', 10, y);
  } else {
    tabela(
      'Por forma de pagamento',
      ['Forma', 'Atendimentos', 'Total', '%'],
      dados.porFormaPagamento.map((p) => [
        nomePagamento(p.formaPagamento),
        String(p.atendimentos),
        dinheiro(p.total),
        `${p.percentual.toLocaleString('pt-BR')}%`,
      ])
    );
    tabela(
      'Por serviço',
      ['Serviço', 'Vezes', 'Total'],
      dados.porServico.map((s) => [s.servico, String(s.vezes), dinheiro(s.total)])
    );
    if (dados.porDia.length > 1) {
      tabela(
        'Por dia',
        ['Dia', 'Atendimentos', 'Total'],
        dados.porDia.map((d) => [dataCurta(d.data), String(d.atendimentos), dinheiro(d.total)])
      );
    }
  }

  rodape(doc, 'Só entram atendimentos concluídos');
  return new File([doc.output('blob')], `${nomeArquivo}.pdf`, { type: 'application/pdf' });
}

// ---------------------------------------------------------------------
// Entregar o arquivo: abre o Compartilhar do celular (imprimir, salvar em
// Arquivos, WhatsApp...). Se o aparelho não tiver, baixa o PDF.
// ---------------------------------------------------------------------
export async function compartilharOuBaixar(arquivo: File, titulo: string) {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: titulo });
      return;
    } catch (e) {
      // O barbeiro fechou o Compartilhar: não é erro, não faz nada
      if (e instanceof DOMException && e.name === 'AbortError') return;
      // Qualquer outro problema: cai para o download abaixo
    }
  }
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = arquivo.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
}
