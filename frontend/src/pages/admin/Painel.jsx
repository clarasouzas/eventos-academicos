import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, ClipboardList, Mic2, Plus, Users } from 'lucide-react'
import Carregando from '../../components/Carregando.jsx'
import Erro from '../../components/Erro.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import Vazio from '../../components/Vazio.jsx'
import { useListaCompleta } from '../../hooks/useApi.js'
import { dataLocal, horario, tipoLegivel } from '../../formatos.js'
import { resumirAtividades, resumirInscricoes } from './resumoPainel.js'

function StatCard({ rotulo, valor, detalhe, icone: Icone }) {
  return (
    <article className="painel-stat">
      <span>{rotulo} <Icone size={18} strokeWidth={1.8} aria-hidden="true" /></span>
      <strong>{valor}</strong>
      <small>{detalhe}</small>
    </article>
  )
}

export default function Painel() {
  const atividades = useListaCompleta('/atividades/?ordering=inicio')
  const inscricoes = useListaCompleta('/inscricoes/')
  const resumo = atividades.dados && resumirAtividades(atividades.dados)
  const pessoas = inscricoes.dados && resumirInscricoes(inscricoes.dados)

  return (
    <div className="container pagina painel">
      <PageHeader secao="ADMINISTRAÇÃO" titulo="Painel de gestão" descricao="Acompanhe a programação e a participação no evento.">
        <Link className="botao botao-primario" to="/admin/atividades/nova"><Plus size={18} strokeWidth={1.8} aria-hidden="true" /> Nova atividade</Link>
      </PageHeader>
      <section aria-labelledby="painel-resumo">
        <div className="painel-secao-cabecalho"><div><h2 id="painel-resumo">Visão geral</h2><p>Dados disponíveis na plataforma.</p></div></div>
        {(atividades.carregando || inscricoes.carregando) && <Carregando texto="Atualizando indicadores..." />}
        {atividades.erro && <Erro erro={atividades.erro} tentarNovamente={atividades.recarregar} />}
        {inscricoes.erro && <Erro erro={inscricoes.erro} tentarNovamente={inscricoes.recarregar} />}
        <div className="painel-stats">
          {resumo && <StatCard rotulo="Atividades" valor={resumo.total} detalhe="Cadastradas na programação" icone={CalendarDays} />}
          {pessoas && <StatCard rotulo="Participantes" valor={pessoas.participantes} detalhe="Pessoas com ao menos uma inscrição" icone={Users} />}
          {pessoas && <StatCard rotulo="Inscrições" valor={pessoas.total} detalhe="Inclui todos os status" icone={ClipboardList} />}
          {resumo && <StatCard rotulo="Com vagas" valor={resumo.comVagas} detalhe={`${resumo.esgotadas} sem vagas disponíveis`} icone={CalendarDays} />}
        </div>
      </section>
      <div className="painel-grade">
        <section className="painel-bloco" aria-labelledby="painel-proximas">
          <div className="painel-secao-cabecalho">
            <div><h2 id="painel-proximas">Próximas atividades</h2><p>Organizadas pela data de início.</p></div>
            <Link className="painel-link" to="/admin/atividades">Ver todas <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" /></Link>
          </div>
          {atividades.carregando && <Carregando />}
          {resumo && resumo.proximas.length === 0 && <Vazio>Nenhuma atividade futura cadastrada.</Vazio>}
          {resumo && resumo.proximas.length > 0 && (
            <div className="painel-lista">
              {resumo.proximas.map(atividade => (
                <Link className="painel-atividade" to={`/admin/atividades/${atividade.id}/inscritos`} key={atividade.id}>
                  <span className="painel-data"><strong>{dataLocal(atividade.inicio, { day: '2-digit' })}</strong><small>{dataLocal(atividade.inicio, { month: 'short' })}</small></span>
                  <span className="painel-atividade-info"><strong>{atividade.titulo}</strong><small>{tipoLegivel(atividade.tipo)} · {horario(atividade.inicio)} · {atividade.local}</small></span>
                  <span className={atividade.vagas_restantes > 0 ? 'painel-disponivel' : 'painel-esgotado'}>{atividade.vagas_restantes > 0 ? `${atividade.vagas_restantes} vagas` : 'Esgotada'}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
        <section className="painel-bloco painel-acoes" aria-labelledby="painel-acoes">
          <div className="painel-secao-cabecalho"><div><h2 id="painel-acoes">Acesso rápido</h2><p>Continue seu trabalho.</p></div></div>
          <Link to="/admin/atividades/nova"><span className="painel-acao-icone"><Plus size={19} strokeWidth={1.8} aria-hidden="true" /></span><span><strong>Criar atividade</strong><small>Adicione à programação</small></span><ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" /></Link>
          <Link to="/admin/palestrantes/novo"><span className="painel-acao-icone"><Mic2 size={19} strokeWidth={1.8} aria-hidden="true" /></span><span><strong>Cadastrar palestrante</strong><small>Gerencie os convidados</small></span><ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" /></Link>
          <Link to="/admin/atividades"><span className="painel-acao-icone"><ClipboardList size={19} strokeWidth={1.8} aria-hidden="true" /></span><span><strong>Gerenciar inscrições</strong><small>Acesse os inscritos por atividade</small></span><ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" /></Link>
        </section>
      </div>
    </div>
  )
}
