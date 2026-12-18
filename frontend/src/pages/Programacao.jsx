import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '../AuthContext.js'
import CartaoAtividade from '../components/CartaoAtividade.jsx'
import Carregando from '../components/Carregando.jsx'
import Erro from '../components/Erro.jsx'
import PageHeader from '../components/PageHeader.jsx'
import Vazio from '../components/Vazio.jsx'
import { useListaCompleta } from '../hooks/useApi.js'
import { dataLocal } from '../formatos.js'

export default function Programacao() {
  const { usuario } = useAuth()
  const [diaSelecionado, setDiaSelecionado] = useState('')
  const [tipo, setTipo] = useState('')
  const [busca, setBusca] = useState('')
  const [comVagas, setComVagas] = useState(false)
  const atividadesApi = useListaCompleta('/atividades/?ordering=inicio')
  const inscricoes = useListaCompleta(
    usuario && !usuario.is_staff ? '/inscricoes/?status=inscrito' : null,
    Boolean(usuario && !usuario.is_staff),
  )
  const itens = atividadesApi.dados || []
  const erro = atividadesApi.erro
  const carregando = atividadesApi.carregando
  const recarregar = atividadesApi.recarregar

  const dias = useMemo(() => {
    const valores = [...new Set(itens.map(item => item.inicio.slice(0, 10)))]
    return valores.sort()
  }, [itens])

  const atividadesInscritas = new Set(
    (inscricoes.dados || []).map(item => item.atividade_resumo.id),
  )
  const atividades = itens.filter(item => {
    const correspondeDia = !diaSelecionado || item.inicio.slice(0, 10) === diaSelecionado
    const correspondeTipo = !tipo || item.tipo === tipo
    const correspondeBusca = !busca || `${item.titulo} ${item.palestrantes.map(p => p.nome).join(' ')}`
      .toLowerCase()
      .includes(busca.toLowerCase())
    return correspondeDia && correspondeTipo && correspondeBusca && (!comVagas || item.vagas_restantes > 0)
  })
  const atividadesPorDia = useMemo(() => {
    const grupos = new Map()
    atividades.forEach(atividade => {
      const dia = atividade.inicio.slice(0, 10)
      if (!grupos.has(dia)) grupos.set(dia, [])
      grupos.get(dia).push(atividade)
    })
    return [...grupos.entries()].sort(([diaA], [diaB]) => diaA.localeCompare(diaB))
  }, [atividades])

  return (
    <div className="container pagina">
      <PageHeader secao="PROGRAMAÇÃO" titulo="Conhecimento em movimento." descricao={usuario && !usuario.is_staff ? `Olá, ${usuario.nome || usuario.email}. Escolha os encontros que vão compor a sua experiência.` : 'Escolha os encontros que vão compor a sua experiência.'}>
        {usuario && !usuario.is_staff && (
          <Link className="botao botao-primario" to="/agenda">Ver minha agenda <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" /></Link>
        )}
      </PageHeader>

      <div className="filtros">
        <label className="campo campo-pesquisa">
          <span className="sr-only">Buscar atividade ou palestrante</span>
          <input
            value={busca}
            onChange={evento => setBusca(evento.target.value)}
            placeholder="Buscar atividade ou palestrante"
          />
        </label>
        <label className="campo">
          <span className="sr-only">Tipo de atividade</span>
          <select value={tipo} onChange={evento => setTipo(evento.target.value)}>
            <option value="">Todos os formatos</option>
            <option value="palestra">Palestra</option>
            <option value="minicurso">Minicurso</option>
            <option value="oficina">Oficina</option>
            <option value="mesa_redonda">Mesa-redonda</option>
          </select>
        </label>
        <label className="check-filtro">
          <input type="checkbox" checked={comVagas} onChange={evento => setComVagas(evento.target.checked)} />
          <span>Com vagas</span>
        </label>
      </div>

      {dias.length > 0 && (
        <div className="abas-dias" role="group" aria-label="Dias da programação">
          <button aria-pressed={!diaSelecionado} className={!diaSelecionado ? 'aba ativa' : 'aba'} onClick={() => setDiaSelecionado('')} type="button">Todos os dias</button>
          {dias.map(dia => (
            <button
              className={diaSelecionado === dia ? 'aba ativa' : 'aba'}
              aria-pressed={diaSelecionado === dia}
              key={dia}
              onClick={() => setDiaSelecionado(dia)}
              type="button"
            >
              {dataLocal(`${dia}T12:00:00`, { weekday: 'short', day: 'numeric', month: 'short' })}
            </button>
          ))}
        </div>
      )}

      {carregando && itens.length === 0 && <Carregando texto="Buscando a programação..." />}
      {erro && <Erro erro={erro} tentarNovamente={recarregar} />}
      {inscricoes.erro && <Erro erro={inscricoes.erro} tentarNovamente={inscricoes.recarregar} />}
      {!carregando && !erro && atividades.length === 0 && (
        <Vazio>Nenhuma atividade encontrada com esses filtros.</Vazio>
      )}
      {!carregando && !erro && atividades.length > 0 && (
        <p className="resultado-lista">{atividades.length} {atividades.length === 1 ? 'atividade encontrada' : 'atividades encontradas'}</p>
      )}
      {atividadesPorDia.map(([dia, atividadesDoDia]) => (
        <section className="programacao-dia" key={dia} aria-labelledby={`dia-${dia}`}>
          <h2 id={`dia-${dia}`}>{dataLocal(`${dia}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2>
          <div className="lista-atividades">
            {atividadesDoDia.map(atividade => (
              <CartaoAtividade
                atividade={atividade}
                inscrita={atividadesInscritas.has(atividade.id)}
                key={atividade.id}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
