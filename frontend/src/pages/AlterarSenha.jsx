import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { api } from '../api/client.js'
import CampoErro from '../components/CampoErro.jsx'
import Erro from '../components/Erro.jsx'

export default function AlterarSenha() {
  const [senhaAtual, setSenhaAtual] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [erro, setErro] = useState(null)
  const [sucesso, setSucesso] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setErro(null)
    setSucesso(false)
    if (novaSenha !== confirmacao) {
      setErro({ dados: { nova_senha: ['As senhas não conferem.'] } })
      return
    }
    setEnviando(true)
    try {
      await api('/auth/alterar-senha/', {
        method: 'POST',
        body: { senha_atual: senhaAtual, nova_senha: novaSenha },
      })
      setSucesso(true)
      setSenhaAtual('')
      setNovaSenha('')
      setConfirmacao('')
    } catch (falha) {
      setErro(falha)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="container pagina pagina-autenticacao">
      <section className="cartao-formulario">
        <Link className="voltar" to="/perfil"><ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" /> Meu perfil</Link>
        <span className="sobretitulo texto-verde">SEGURANÇA</span>
        <h1>Alterar senha.</h1>
        {erro && <Erro erro={erro} />}
        {sucesso && <div className="alerta alerta-sucesso" role="status">Senha alterada com sucesso.</div>}
        <form onSubmit={enviar}>
          <label className="campo">Senha atual<input autoComplete="current-password" onChange={evento => setSenhaAtual(evento.target.value)} required type="password" value={senhaAtual} /><CampoErro erro={erro?.dados?.senha_atual} /></label>
          <label className="campo">Nova senha<input autoComplete="new-password" minLength="8" onChange={evento => setNovaSenha(evento.target.value)} required type="password" value={novaSenha} /><CampoErro erro={erro?.dados?.nova_senha} /></label>
          <label className="campo">Confirmar nova senha<input autoComplete="new-password" onChange={evento => setConfirmacao(evento.target.value)} required type="password" value={confirmacao} /></label>
          <button className="botao botao-primario largura-total" disabled={enviando} type="submit">{enviando ? 'Salvando...' : 'Alterar senha'}</button>
        </form>
      </section>
    </div>
  )
}
