const API = import.meta.env?.VITE_API_URL?.replace(/\/+$/, '')
let geracaoSessao = 0
let renovacaoEmAndamento = null
let refreshRenovado = null

function urlDaApi(caminho) {
  if (!API) {
    throw new Error('Configure VITE_API_URL no ambiente do frontend.')
  }
  return caminho.startsWith('http') ? caminho : `${API}${caminho}`
}

function prepararRequisicao(caminho, opcoes = {}) {
  const { method = 'GET', body, headers = {}, signal, autenticacao = true } = opcoes
  const cabecalhos = { ...headers }
  const access = autenticacao && localStorage.getItem('access')
  if (access) cabecalhos.Authorization = `Bearer ${access}`

  let conteudo = body
  if (body !== undefined && !(body instanceof FormData)) {
    cabecalhos['Content-Type'] = 'application/json'
    conteudo = JSON.stringify(body)
  }
  return fetch(urlDaApi(caminho), {
    method,
    headers: cabecalhos,
    body: conteudo,
    signal,
  })
}

function removerTokens() {
  geracaoSessao += 1
  refreshRenovado = null
  localStorage.removeItem('access')
  localStorage.removeItem('refresh')
}

function voltarParaLogin() {
  removerTokens()
  if (window.location.pathname !== '/login') {
    window.location.assign('/login')
  }
}

async function executarRenovacao(geracao) {
  const refresh = localStorage.getItem('refresh')
  if (!refresh) return false

  const resposta = await fetch(urlDaApi('/auth/renovar/'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })
  if (geracao !== geracaoSessao || refresh !== localStorage.getItem('refresh')) return false
  if (resposta.status === 400 || resposta.status === 401) return false
  if (!resposta.ok) throw { status: resposta.status, dados: await lerResposta(resposta) }
  const tokens = await resposta.json()
  if (geracao !== geracaoSessao || refresh !== localStorage.getItem('refresh')) return false
  if (!tokens.access) throw new Error('A resposta de renovação não contém um token de acesso.')
  localStorage.setItem('access', tokens.access)
  if (tokens.refresh) {
    localStorage.setItem('refresh', tokens.refresh)
    refreshRenovado = tokens.refresh
  }
  return true
}

function renovarToken(geracao) {
  if (renovacaoEmAndamento?.geracao === geracao) return renovacaoEmAndamento.promessa
  const promessa = executarRenovacao(geracao).finally(() => {
    if (renovacaoEmAndamento?.promessa === promessa) renovacaoEmAndamento = null
  })
  renovacaoEmAndamento = { geracao, promessa }
  return promessa
}

async function lerResposta(resposta) {
  if (resposta.status === 204) return null
  const texto = await resposta.text()
  if (!texto) return null
  try {
    return JSON.parse(texto)
  } catch {
    return texto
  }
}

export async function api(caminho, opcoes = {}) {
  const autenticacao = opcoes.autenticacao !== false
  const geracao = geracaoSessao
  const accessInicial = autenticacao ? localStorage.getItem('access') : null
  const refreshInicial = autenticacao ? localStorage.getItem('refresh') : null
  let resposta = await prepararRequisicao(caminho, opcoes)

  const sessaoMudou = () => {
    const refreshAtual = localStorage.getItem('refresh')
    return geracao !== geracaoSessao || (
      refreshInicial !== refreshAtual && !(refreshRenovado && refreshAtual === refreshRenovado)
    )
  }
  if (autenticacao && sessaoMudou()) {
    throw { status: 401, sessaoEncerrada: true }
  }
  if (autenticacao && resposta.status === 401) {
    const temTokens = localStorage.getItem('access') || localStorage.getItem('refresh')
    const accessAtual = localStorage.getItem('access')
    const renovado = temTokens && (
      (accessAtual && accessAtual !== accessInicial) || await renovarToken(geracao)
    )
    if (sessaoMudou()) {
      throw { status: 401, sessaoEncerrada: true }
    }
    if (renovado) {
      resposta = await prepararRequisicao(caminho, opcoes)
      if (sessaoMudou()) throw { status: 401, sessaoEncerrada: true }
      if (resposta.status === 401) voltarParaLogin()
    } else if (temTokens) {
      voltarParaLogin()
    }
  }

  const dados = await lerResposta(resposta)
  if (!resposta.ok) {
    throw { status: resposta.status, dados, login: !autenticacao && caminho === '/auth/login/' }
  }
  return dados
}

export async function buscarTodas(caminho) {
  const itens = []
  let proxima = caminho
  while (proxima) {
    const pagina = await api(proxima)
    if (!Array.isArray(pagina?.results)) {
      throw new Error('Não foi possível interpretar a lista retornada pelo servidor.')
    }
    itens.push(...pagina.results)
    proxima = pagina.next
  }
  return itens
}

export function mensagemDeErro(erro) {
  if (!erro?.status) return erro?.name === 'TypeError'
    ? 'Não foi possível conectar ao servidor. Tente novamente.'
    : erro?.message || 'Não foi possível conectar ao servidor.'
  if (erro.status === 401) return erro.login
    ? 'E-mail ou senha inválidos.'
    : 'Sua sessão expirou. Entre novamente.'
  if (erro.status === 403) return 'Você não tem permissão para esta ação.'
  if (erro.status === 404) return 'Não encontrado.'
  if (erro.status === 429) return 'Muitas tentativas. Aguarde e tente novamente.'
  if (erro.status === 503) return erro.dados?.detail || 'O serviço está temporariamente indisponível. Tente novamente.'

  const dados = erro.dados
  if (typeof dados === 'string') return dados
  if (Array.isArray(dados)) return dados.join(' ')
  if (dados?.detail) return dados.detail
  if (dados?.non_field_errors) return dados.non_field_errors.join(' ')
  if (dados && typeof dados === 'object') {
    return Object.entries(dados)
      .map(([campo, mensagens]) => {
        const lista = Array.isArray(mensagens) ? mensagens : [mensagens]
        return `${campo}: ${lista.join(' ')}`
      })
      .join(' ')
  }
  if (erro.status === 409) return 'Esta ação está em conflito com os dados atuais.'
  return 'Não foi possível concluir a solicitação.'
}

export function limparTokens() {
  removerTokens()
}
