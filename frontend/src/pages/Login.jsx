import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext.js'
import CampoErro from '../components/CampoErro.jsx'
import Erro from '../components/Erro.jsx'
import Marca from '../components/Marca.jsx'

export default function Login() {
  const { entrar } = useAuth()
  const navegar = useNavigate()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      const usuario = await entrar(email, senha)
      navegar(usuario.is_staff ? '/admin/atividades' : '/programacao', { replace: true })
    } catch (falha) {
      setErro(falha)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="container pagina pagina-autenticacao">
      <section className="cartao-formulario">
        <div className="marca marca-autenticacao"><Marca /></div>
        <span className="sobretitulo texto-verde">BEM-VINDO DE VOLTA</span>
        <h1>Entre na conversa.</h1>
        <p>Acesse sua conta para organizar sua agenda.</p>
        {erro && <Erro erro={erro} />}
        <form onSubmit={enviar}>
          <label className="campo">
            E-mail
            <input autoComplete="email" onChange={evento => setEmail(evento.target.value)} required type="email" value={email} />
            <CampoErro erro={erro?.dados?.username || erro?.dados?.email} />
          </label>
          <label className="campo">
            Senha
            <input autoComplete="current-password" onChange={evento => setSenha(evento.target.value)} required type="password" value={senha} />
            <CampoErro erro={erro?.dados?.password} />
          </label>
          <button className="botao botao-primario largura-total" disabled={enviando} type="submit">
            {enviando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
        <p className="texto-secundario">Ainda não tem conta? <Link to="/cadastro">Criar conta</Link></p>
      </section>
    </div>
  )
}
