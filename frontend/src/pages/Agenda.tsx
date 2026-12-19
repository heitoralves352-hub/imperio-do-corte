import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Agendamento } from '../api/tipos';
import { useAuth } from '../auth/AuthContext';
import { BarraTopo } from '../components/BarraTopo';
import { BotaoCalendario } from '../components/BotaoCalendario';
import { IconeImpressora } from '../components/Icones';
import { VisaoDia } from '../components/VisaoDia';
import { VisaoSemana } from '../components/VisaoSemana';
import { dataValida, hoje, inicioDaSemana } from '../utils/formatos';
import { compartilharOuBaixar, ehCelular, pdfDaSemana, prepararPdf } from '../utils/pdf';

type Visao = 'dia' | 'semana';

// Tela Agenda, com duas visões: Dia e Semana.
// Tudo fica no endereço, assim ao voltar de outra tela nada se perde:
//   /                               -> hoje, visão Dia
//   /?data=2026-12-22               -> dia 22, visão Dia
//   /?visao=semana&data=2026-12-22  -> semana do dia 22
export function Agenda() {
  const { sessao } = useAuth();
  const [parametros, setParametros] = useSearchParams();

  const visao: Visao = parametros.get('visao') === 'semana' ? 'semana' : 'dia';
  const dataNaUrl = parametros.get('data');
  const data = dataValida(dataNaUrl) ? dataNaUrl : hoje();

  // Agendamentos da semana que está na tela (a VisaoSemana avisa quando chegam).
  // useCallback: a função é sempre a mesma, para a VisaoSemana não buscar de novo à toa.
  const [semana, setSemana] = useState<{ inicio: string; lista: Agendamento[] } | null>(null);
  const aoCarregarSemana = useCallback((inicio: string, lista: Agendamento[]) => setSemana({ inicio, lista }), []);
  const semanaPronta = semana?.inicio === inicioDaSemana(data);

  // No celular, o botão monta um PDF; no computador, abre a impressão
  const [celular] = useState(ehCelular);
  const [gerando, setGerando] = useState(false);
  useEffect(prepararPdf, []); // já deixa a biblioteca de PDF pronta no celular

  async function imprimir() {
    if (!celular) {
      window.print();
      return;
    }
    if (!semana || !semanaPronta) return;
    setGerando(true);
    try {
      const arquivo = await pdfDaSemana({
        nomeBarbearia: sessao?.barbearia.nome ?? '',
        inicio: semana.inicio,
        horaInicio: sessao?.barbearia.horaInicio ?? 7,
        horaFim: sessao?.barbearia.horaFim ?? 22,
        agendamentos: semana.lista,
      });
      await compartilharOuBaixar(arquivo, 'Agenda da semana');
    } finally {
      setGerando(false);
    }
  }

  // Troca o dia e/ou a visão mudando o endereço
  // (o que for "padrão" fica de fora, para o endereço ficar curto)
  function irPara(novaData: string, novaVisao: Visao = visao) {
    const novos: Record<string, string> = {};
    if (novaVisao === 'semana') novos.visao = 'semana';
    if (novaData !== hoje()) novos.data = novaData;
    setParametros(novos);
  }

  return (
    <section className={`pagina agenda visao-${visao}`}>
      <BarraTopo
        titulo="Agenda"
        acoes={
          <>
            <BotaoCalendario valor={data} aoEscolher={(d) => irPara(d)} />
            {visao === 'semana' && (
              <button type="button" className="botao-imprimir" onClick={imprimir} disabled={gerando || !semanaPronta}>
                <IconeImpressora /> {gerando ? 'Gerando…' : celular ? 'PDF' : 'Imprimir'}
              </button>
            )}
          </>
        }
      />

      {/* Dia | Semana (o dia escolhido continua o mesmo ao trocar) */}
      <div className="abas abas-2 agenda-abas" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={visao === 'dia'}
          className={`aba${visao === 'dia' ? ' marcada' : ''}`}
          onClick={() => irPara(data, 'dia')}
        >
          Dia
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={visao === 'semana'}
          className={`aba${visao === 'semana' ? ' marcada' : ''}`}
          onClick={() => irPara(data, 'semana')}
        >
          Semana
        </button>
      </div>

      {visao === 'dia' ? <VisaoDia data={data} irPara={irPara} /> : <VisaoSemana data={data} irPara={irPara} aoCarregar={aoCarregarSemana} />}
    </section>
  );
}
