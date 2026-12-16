import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { api } from '../api/client.js'
import CampoErro from '../components/CampoErro.jsx'
import Carregando from '../components/Carregando.jsx'
import Erro from '../components/Erro.jsx'
import { useApi } from '../hooks/useApi.js'

export default function Avaliar() {
  const { id } = useParams()
  const navegar = useNavigate()
  const inscricao = useApi(`/inscricoes/${id}/`)
  const [nota, setNota] = useState('')
  const [comentario, setComentario] = useState('')
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      await api(`/inscricoes/${id}/avaliar/`, {
        method: 'POST',
        body: { nota: Number(nota), comentario },
      })
      navegar('/agenda', { replace: true })
    } catch (falha) {
      setErro(falha)
    } finally {
      setEnviando(false)
    }
  }

  if (inscricao.carregando) return <div className="container pagina"><Carregando /></div>
  if (inscricao.erro) return <div className="container pagina"><Erro erro={inscricao.erro} tentarNovamente={inscricao.recarregar} /></div>

  return (
    <div className="container pagina pagina-autenticacao">
      <section className="cartao-formulario">
        <Link className="voltar" to="/agenda"><ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" /> Minha agenda</Link>
        <span className="sobretitulo texto-verde">COMPARTILHE SUA EXPERIÊNCIA</span>
        <h1>Avaliar atividade.</h1>
        <p>{inscricao.dados?.atividade_resumo?.titulo}</p>
        {erro && <Erro erro={erro} />}
        <form onSubmit={enviar}>
          <label className="campo">
            Sua nota
            <select required value={nota} onChange={evento => setNota(evento.target.value)}>
              <option value="">Escolha de 1 a 5</option>
              {[5, 4, 3, 2, 1].map(valor => <option key={valor} value={valor}>{valor} {valor === 1 ? 'estrela' : 'estrelas'}</option>)}
            </select>
            <CampoErro erro={erro?.dados?.nota} />
          </label>
          <label className="campo">
            Comentário (opcional)
            <textarea maxLength="4000" onChange={evento => setComentario(evento.target.value)} rows="5" value={comentario} />
            <CampoErro erro={erro?.dados?.comentario} />
          </label>
          <button className="botao botao-primario largura-total" disabled={enviando} type="submit">{enviando ? 'Enviando...' : 'Enviar avaliação'}</button>
        </form>
      </section>
    </div>
  )
}
