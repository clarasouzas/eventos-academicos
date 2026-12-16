import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext.js'
import CampoErro from '../components/CampoErro.jsx'
import Erro from '../components/Erro.jsx'
import Marca from '../components/Marca.jsx'

export default function Cadastro() {
  const { cadastrar } = useAuth()
  const navegar = useNavigate()
  const [formulario, setFormulario] = useState({ nome: '', email: '', senha: '' })
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)

  function atualizar(evento) {
    setFormulario(atual => ({ ...atual, [evento.target.name]: evento.target.value }))
  }

  async function enviar(evento) {
    evento.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      await cadastrar(formulario.nome, formulario.email, formulario.senha)
      navegar('/programacao', { replace: true })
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
        <span className="sobretitulo texto-verde">FAÇA PARTE</span>
        <h1>Seu próximo encontro começa aqui.</h1>
        <p>Crie sua conta e monte uma agenda que combina com você.</p>
        {erro && <Erro erro={erro} />}
        <form onSubmit={enviar}>
          <label className="campo">
            Nome
            <input autoComplete="name" name="nome" onChange={atualizar} required value={formulario.nome} />
            <CampoErro erro={erro?.dados?.nome} />
          </label>
          <label className="campo">
            E-mail
            <input autoComplete="email" name="email" onChange={atualizar} required type="email" value={formulario.email} />
            <CampoErro erro={erro?.dados?.email} />
          </label>
          <label className="campo">
            Senha
            <input autoComplete="new-password" minLength="8" name="senha" onChange={atualizar} required type="password" value={formulario.senha} />
            <CampoErro erro={erro?.dados?.senha} />
          </label>
          <button className="botao botao-primario largura-total" disabled={enviando} type="submit">
            {enviando ? 'Criando conta...' : 'Criar conta'}
          </button>
        </form>
        <p className="texto-secundario">Já tem cadastro? <Link to="/login">Entrar</Link></p>
      </section>
    </div>
  )
}
