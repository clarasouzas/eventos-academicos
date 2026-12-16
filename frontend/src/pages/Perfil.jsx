import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '../AuthContext.js'
import { api } from '../api/client.js'
import CampoErro from '../components/CampoErro.jsx'
import Erro from '../components/Erro.jsx'

export default function Perfil() {
  const { usuario, setUsuario } = useAuth()
  const [nome, setNome] = useState(usuario.nome || '')
  const [erro, setErro] = useState(null)
  const [salvo, setSalvo] = useState(false)
  const [salvando, setSalvando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setErro(null)
    setSalvo(false)
    setSalvando(true)
    try {
      const atualizado = await api('/auth/eu/', {
        method: 'PATCH',
        body: { nome },
      })
      setUsuario(atualizado)
      setSalvo(true)
    } catch (falha) {
      setErro(falha)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="container pagina pagina-autenticacao">
      <section className="cartao-formulario">
        <div className="perfil-identidade">
          <span className="perfil-avatar" aria-hidden="true">{(usuario.nome || usuario.email).slice(0, 1).toUpperCase()}</span>
          <span><strong>{usuario.nome || usuario.email}</strong><small>{usuario.is_staff ? 'Administração' : 'Participante'}</small></span>
        </div>
        <span className="sobretitulo texto-verde">SUA CONTA</span>
        <h1>Meu perfil.</h1>
        {erro && <Erro erro={erro} />}
        {salvo && <div className="alerta alerta-sucesso" role="status">Perfil atualizado.</div>}
        <form onSubmit={enviar}>
          <label className="campo">
            Nome
            <input autoComplete="name" onChange={evento => setNome(evento.target.value)} required value={nome} />
            <CampoErro erro={erro?.dados?.nome} />
          </label>
          <label className="campo">
            E-mail
            <input readOnly value={usuario.email} />
          </label>
          <button className="botao botao-primario largura-total" disabled={salvando} type="submit">{salvando ? 'Salvando...' : 'Salvar perfil'}</button>
        </form>
        <Link className="link-secundario" to="/alterar-senha">Alterar senha <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" /></Link>
      </section>
    </div>
  )
}
