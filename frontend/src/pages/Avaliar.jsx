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
  const [erroNota, setErroNota] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setErro(null)
    if (!nota) {
      setErroNota('Selecione uma nota de 1 a 5 estrelas.')
      return
    }
    setErroNota('')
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
          <div className="campo">
            <span>Sua nota</span>
            <div className="seletor-estrelas" role="group" aria-label="Selecione uma nota de 1 a 5 estrelas">
              {[1, 2, 3, 4, 5].map(valor => (
                <button aria-pressed={Number(nota) >= valor} aria-label={`${valor} ${valor === 1 ? 'estrela' : 'estrelas'}`} className={Number(nota) >= valor ? 'estrela selecionada' : 'estrela'} key={valor} onClick={() => { setNota(String(valor)); setErroNota('') }} type="button">★</button>
              ))}
            </div>
            {erroNota && <span className="erro-campo" role="alert">{erroNota}</span>}
            <CampoErro erro={erro?.dados?.nota} />
          </div>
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
