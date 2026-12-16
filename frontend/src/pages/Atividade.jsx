import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../AuthContext.js'
import { api } from '../api/client.js'
import Carregando from '../components/Carregando.jsx'
import Erro from '../components/Erro.jsx'
import { useApi, useListaCompleta } from '../hooks/useApi.js'
import { dataLocal, horario, imagemUrl, tipoLegivel } from '../formatos.js'

export default function AtividadeDetalhe() {
  const { id } = useParams()
  const { usuario } = useAuth()
  const atividade = useApi(`/atividades/${id}/`)
  const inscricoes = useListaCompleta(
    usuario && !usuario.is_staff ? '/inscricoes/?status=inscrito' : null,
    Boolean(usuario && !usuario.is_staff),
  )
  const [erroAcao, setErroAcao] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const dados = atividade.dados
  const inscricao = inscricoes.dados?.find(
    item => item.atividade_resumo.id === Number(id),
  )
  const comecou = dados && new Date(dados.inicio) <= new Date()

  async function executarAcao() {
    setErroAcao(null)
    setEnviando(true)
    try {
      if (inscricao) {
        await api(`/inscricoes/${inscricao.id}/cancelar/`, { method: 'POST' })
      } else {
        await api('/inscricoes/', { method: 'POST', body: { atividade: Number(id) } })
      }
      atividade.recarregar()
      inscricoes.recarregar()
    } catch (erro) {
      setErroAcao(erro)
      atividade.recarregar()
      inscricoes.recarregar()
    } finally {
      setEnviando(false)
    }
  }

  if (atividade.carregando) return <div className="container pagina"><Carregando /></div>
  if (atividade.erro) return <div className="container pagina"><Erro erro={atividade.erro} tentarNovamente={atividade.recarregar} /></div>
  if (!dados) return null

  return (
    <div className="container pagina">
      <Link className="voltar" to="/programacao"><ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" /> Voltar à programação</Link>
      <div className="detalhe-atividade">
        <div className="detalhe-capa">
          {dados.imagem && <img src={imagemUrl(dados.imagem)} alt="" />}
          <span className="etiqueta">{tipoLegivel(dados.tipo)}</span>
        </div>
        <div className="detalhe-conteudo">
          <span className="sobretitulo texto-verde">{dataLocal(dados.inicio, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <h1>{dados.titulo}</h1>
          <p className="texto-destaque">{dados.descricao || 'Detalhes desta atividade serão divulgados em breve.'}</p>
          <div className="detalhe-infos">
            <div><span>HORÁRIO</span><strong>{horario(dados.inicio)} — {horario(dados.fim)}</strong></div>
            <div><span>LOCAL</span><strong>{dados.local}</strong></div>
            <div><span>DURAÇÃO</span><strong>{dados.carga_horaria}h</strong></div>
            <div><span>VAGAS</span><strong>{dados.vagas_restantes} disponíveis</strong></div>
          </div>
          <section className="palestrantes-atividade">
            <h2>Quem conduz a conversa</h2>
            <div className="palestrantes-inline">
              {dados.palestrantes.map(palestrante => (
                <Link to={`/palestrantes/${palestrante.id}`} key={palestrante.id}>
                  {palestrante.nome}<span>{palestrante.instituicao}</span>
                </Link>
              ))}
            </div>
          </section>
          {usuario && !usuario.is_staff ? (
            <>
              {erroAcao && <Erro erro={erroAcao} />}
              {comecou ? (
                <p className="aviso">As inscrições para esta atividade foram encerradas.</p>
              ) : inscricoes.carregando ? (
                <p className="aviso" role="status">Consultando sua inscrição...</p>
              ) : inscricoes.erro ? (
                <Erro erro={inscricoes.erro} tentarNovamente={inscricoes.recarregar} />
              ) : (
                <button
                  className={inscricao ? 'botao botao-contorno' : 'botao botao-primario'}
                  disabled={enviando || (!inscricao && dados.vagas_restantes < 1)}
                  onClick={executarAcao}
                  type="button"
                >
                  {enviando ? 'Aguarde...' : inscricao ? 'Cancelar inscrição' : dados.vagas_restantes ? 'Inscrever-se' : 'Vagas esgotadas'}
                </button>
              )}
            </>
          ) : !usuario ? (
            <Link className="botao botao-primario" to="/login">Entre para se inscrever</Link>
          ) : null}
        </div>
      </div>
    </div>
  )
}
