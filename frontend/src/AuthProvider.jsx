import { useEffect, useRef, useState } from 'react'
import { api, limparTokens } from './api/client.js'
import { AuthContext } from './AuthContext.js'

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [carregando, setCarregando] = useState(
    () => Boolean(localStorage.getItem('access') || localStorage.getItem('refresh')),
  )
  const [erroSessao, setErroSessao] = useState(null)
  const [tentativa, setTentativa] = useState(0)
  const operacaoSessao = useRef(0)

  useEffect(() => {
    let ativo = true
    const operacao = operacaoSessao.current
    const atual = () => ativo && operacao === operacaoSessao.current
    if (localStorage.getItem('access') || localStorage.getItem('refresh')) {
      setCarregando(true)
      setErroSessao(null)
      api('/auth/eu/')
        .then(dados => {
          if (atual()) setUsuario(dados)
        })
        .catch(erro => {
          if (atual()) {
            setUsuario(null)
            setErroSessao(erro)
          }
        })
        .finally(() => {
          if (atual()) setCarregando(false)
        })
    } else setCarregando(false)
    return () => {
      ativo = false
    }
  }, [tentativa])

  async function entrar(email, senha) {
    const operacao = ++operacaoSessao.current
    setCarregando(false)
    setErroSessao(null)
    limparTokens()
    setUsuario(null)
    const tokens = await api('/auth/login/', {
      method: 'POST',
      body: { username: email.trim().toLowerCase(), password: senha },
      autenticacao: false,
    })
    if (operacao !== operacaoSessao.current) throw { status: 401, sessaoEncerrada: true }
    localStorage.setItem('access', tokens.access)
    localStorage.setItem('refresh', tokens.refresh)
    try {
      const usuarioAtual = await api('/auth/eu/')
      if (operacao !== operacaoSessao.current) throw { status: 401, sessaoEncerrada: true }
      setUsuario(usuarioAtual)
      setErroSessao(null)
      return usuarioAtual
    } catch (erro) {
      if (operacao === operacaoSessao.current) limparTokens()
      throw erro
    }
  }

  async function cadastrar(nome, email, senha) {
    await api('/auth/cadastro/', {
      method: 'POST',
      body: { nome, email, senha },
      autenticacao: false,
    })
    await entrar(email, senha)
  }

  function sair() {
    operacaoSessao.current += 1
    limparTokens()
    setUsuario(null)
    setErroSessao(null)
    setCarregando(false)
  }

  return (
    <AuthContext.Provider
      value={{ usuario, setUsuario, carregando, erroSessao, recarregarSessao: () => setTentativa(valor => valor + 1), entrar, cadastrar, sair }}
    >
      {children}
    </AuthContext.Provider>
  )
}
