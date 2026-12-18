import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import Carregando from '../components/Carregando.jsx'
import Erro from '../components/Erro.jsx'
import Vazio from '../components/Vazio.jsx'
import { useListaCompleta } from '../hooks/useApi.js'
import { dataLocal, horario, tipoLegivel } from '../formatos.js'

export default function Agenda() {
  const { dados, erro, carregando, recarregar } =
    useListaCompleta('/inscricoes/?ordering=atividade__inicio')
  const itens = dados || []
  const [aba, setAba] = useState('proximas')
  const [pagina, setPagina] = useState(0)
  const [erroAcao, setErroAcao] = useState(null)
  const [sucesso, setSucesso] = useState('')

  const filtradas = useMemo(() => itens.filter(inscricao => {
    const passou = new Date(inscricao.atividade_resumo.inicio) < new Date()
    return aba === 'passadas' ? passou : !passou
  }), [aba, itens])
  const paginaAtual = Math.min(pagina, Math.max(0, Math.ceil(filtradas.length / 10) - 1))
  const itensDaPagina = filtradas.slice(paginaAtual * 10, paginaAtual * 10 + 10)
  const gruposPorDia = useMemo(() => {
    const grupos = new Map()
    itensDaPagina.forEach(inscricao => {
      const inicio = inscricao.atividade_resumo.inicio
      const chave = dataLocal(inicio, { day: '2-digit', month: '2-digit', year: 'numeric' })
      if (!grupos.has(chave)) {
        grupos.set(chave, { chave, data: dataLocal(inicio, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), inscricoes: [] })
      }
      grupos.get(chave).inscricoes.push(inscricao)
    })
    return [...grupos.values()]
  }, [itensDaPagina])

  async function cancelar(id) {
    setErroAcao(null)
    setSucesso('')
    try {
      await api(`/inscricoes/${id}/cancelar/`, { method: 'POST' })
      setSucesso('Inscrição cancelada.')
      recarregar()
    } catch (falha) {
      setErroAcao(falha)
    }
  }

  return (
    <div className="container pagina">
      <div className="cabecalho-pagina">
        <div>
          <span className="sobretitulo texto-verde">SUA PROGRAMAÇÃO</span>
          <h1>Minha agenda.</h1>
          <p>Todos os encontros que você escolheu, em um só lugar.</p>
        </div>
        <Link className="botao botao-contorno" to="/certificado">Ver certificado</Link>
      </div>
      <div className="abas-dias" role="group" aria-label="Período da agenda">
        <button aria-pressed={aba === 'proximas'} className={aba === 'proximas' ? 'aba ativa' : 'aba'} onClick={() => { setAba('proximas'); setPagina(0) }} type="button">Próximas</button>
        <button aria-pressed={aba === 'passadas'} className={aba === 'passadas' ? 'aba ativa' : 'aba'} onClick={() => { setAba('passadas'); setPagina(0) }} type="button">Passadas</button>
      </div>
      {carregando && itens.length === 0 && <Carregando texto="Carregando sua agenda..." />}
      {erro && <Erro erro={erro} tentarNovamente={recarregar} />}
      {sucesso && <div className="alerta alerta-sucesso" role="status">{sucesso}</div>}
      {erroAcao && <Erro erro={erroAcao} />}
      {!carregando && !erro && itens.length === 0 && (
        <Vazio>Você ainda não se inscreveu em nenhuma atividade</Vazio>
      )}
      {!carregando && !erro && itens.length > 0 && filtradas.length === 0 && (
        <Vazio>{aba === 'passadas' ? 'Nenhuma atividade passada.' : 'Nenhuma atividade futura.'}</Vazio>
      )}
      <div className="lista-agenda">
        {gruposPorDia.map(grupo => (
          <section className="agenda-grupo" key={grupo.chave}>
            <h2 className="agenda-dia-titulo">{grupo.data}</h2>
            {grupo.inscricoes.map(inscricao => {
              const atividade = inscricao.atividade_resumo
              const inicio = new Date(atividade.inicio)
              const podeCancelar = inscricao.status === 'inscrito' && inicio > new Date()
              return (
                <article className="item-agenda" key={inscricao.id}>
                  <div className="agenda-data">
                    <strong>{dataLocal(atividade.inicio, { day: '2-digit' })}</strong>
                    <span>{dataLocal(atividade.inicio, { month: 'short' })}</span>
                  </div>
                  <div className="agenda-info">
                    <span className="sobretitulo texto-verde">{tipoLegivel(atividade.tipo)} · {horario(atividade.inicio)}</span>
                    <h2><Link to={`/atividades/${atividade.id}`}>{atividade.titulo}</Link></h2>
                    <p>{atividade.local} · <span className={`status status-${inscricao.status}`}>{inscricao.status}</span></p>
                  </div>
                  <div className="agenda-acoes">
                    {podeCancelar && <button className="botao botao-contorno botao-pequeno" onClick={() => cancelar(inscricao.id)} type="button">Cancelar</button>}
                    {inscricao.status === 'presente' && !inscricao.nota && <Link className="botao botao-primario botao-pequeno" to={`/avaliar/${inscricao.id}`}>Avaliar</Link>}
                    {inscricao.nota && <span className="nota">Sua nota: {inscricao.nota}/5</span>}
                  </div>
                </article>
              )
            })}
          </section>
        ))}
      </div>
      {filtradas.length > 10 && (
        <nav className="paginacao" aria-label="Páginas da agenda">
          <button className="botao botao-contorno botao-pequeno" disabled={paginaAtual === 0} onClick={() => setPagina(paginaAtual - 1)} type="button">Anterior</button>
          <span>Página {paginaAtual + 1} de {Math.ceil(filtradas.length / 10)}</span>
          <button className="botao botao-contorno botao-pequeno" disabled={(paginaAtual + 1) * 10 >= filtradas.length} onClick={() => setPagina(paginaAtual + 1)} type="button">Próxima</button>
        </nav>
      )}
    </div>
  )
}
