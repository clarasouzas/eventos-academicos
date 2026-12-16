import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

process.env.VITE_API_URL = 'http://example.test/api'
let servidor
let cliente
let formatos
let CartaoAtividade
let Agenda
let painel
let valores
let redirecionamentos

before(async () => {
  servidor = await createServer({
    configFile: false,
    plugins: [
      react(),
      {
        name: 'agenda-test-hook',
        enforce: 'pre',
        resolveId(source, importer) {
          if (source === '../hooks/useApi.js' && importer?.endsWith('/src/pages/Agenda.jsx')) {
            return '\0agenda-test-hook'
          }
        },
        load(id) {
          if (id === '\0agenda-test-hook') {
            return 'export function useListaCompleta() { return globalThis.dadosTesteAgenda }'
          }
        },
      },
    ],
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  })
  cliente = await servidor.ssrLoadModule('/src/api/client.js')
  formatos = await servidor.ssrLoadModule('/src/formatos.js')
  CartaoAtividade = (await servidor.ssrLoadModule('/src/components/CartaoAtividade.jsx')).default
  Agenda = (await servidor.ssrLoadModule('/src/pages/Agenda.jsx')).default
  painel = await servidor.ssrLoadModule('/src/pages/admin/resumoPainel.js')
})

after(async () => {
  await servidor?.close()
})

beforeEach(() => {
  valores = new Map()
  redirecionamentos = []
  globalThis.localStorage = {
    getItem: chave => valores.get(chave) ?? null,
    setItem: (chave, valor) => valores.set(chave, valor),
    removeItem: chave => valores.delete(chave),
  }
  globalThis.window = { location: { pathname: '/', assign: destino => redirecionamentos.push(destino) } }
  cliente.limparTokens()
})

function resposta(dados, status = 200) {
  return new Response(JSON.stringify(dados), { status })
}

function iniciarSessao() {
  valores.set('access', 'antigo')
  valores.set('refresh', 'refresh')
}

test('tema inicial é escuro sem preferência e respeita a preferência clara', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<html[^>]+data-tema="escuro"/)
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]
  assert.ok(script)
  for (const [preferencia, esperado] of [[null, 'escuro'], ['claro', 'claro'], ['inválido', 'escuro']]) {
    const document = { documentElement: { dataset: { tema: 'escuro' } } }
    runInNewContext(script, { document, localStorage: { getItem: () => preferencia } })
    assert.equal(document.documentElement.dataset.tema, esperado)
  }
})

test('agenda com mais de dez inscrições apresenta apenas uma paginação', () => {
  const atividade = {
    id: 1, titulo: 'Atividade', tipo: 'palestra', local: 'Auditório',
    inicio: '2100-01-01T10:00:00Z',
  }
  globalThis.dadosTesteAgenda = {
    dados: Array.from({ length: 11 }, (_, i) => ({
      id: i + 1, status: 'inscrito', atividade_resumo: atividade,
    })),
    carregando: false,
    erro: null,
    recarregar() {},
  }
  try {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Agenda)))
    assert.equal((html.match(/aria-label="Páginas da agenda"/g) || []).length, 1)
    assert.equal((html.match(/class="item-agenda"/g) || []).length, 10)
  } finally {
    delete globalThis.dadosTesteAgenda
  }
})

test('renova o token e repete a requisição original', async () => {
  iniciarSessao()
  const chamadas = []
  globalThis.fetch = async (url, opcoes) => {
    chamadas.push([url, opcoes])
    if (url.endsWith('/auth/renovar/')) return resposta({ access: 'novo' })
    return opcoes.headers.Authorization === 'Bearer novo' ? resposta({ ok: true }) : resposta({}, 401)
  }
  assert.deepEqual(await cliente.api('/privado/'), { ok: true })
  assert.equal(valores.get('access'), 'novo')
  assert.equal(chamadas.length, 3)
})

test('requisições simultâneas compartilham uma renovação', async () => {
  iniciarSessao()
  let renovar
  let total = 0
  globalThis.fetch = async (url, opcoes) => {
    if (url.endsWith('/auth/renovar/')) {
      total += 1
      return new Promise(resolve => { renovar = resolve })
    }
    return opcoes.headers.Authorization === 'Bearer novo' ? resposta({ ok: true }) : resposta({}, 401)
  }
  const primeira = cliente.api('/um/')
  const segunda = cliente.api('/dois/')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(total, 1)
  renovar(resposta({ access: 'novo' }))
  assert.deepEqual(await Promise.all([primeira, segunda]), [{ ok: true }, { ok: true }])
})

test('refresh concluído após logout não restaura tokens nem repete a chamada', async () => {
  iniciarSessao()
  let renovar
  let chamadasProtegidas = 0
  globalThis.fetch = async url => {
    if (url.endsWith('/auth/renovar/')) return new Promise(resolve => { renovar = resolve })
    chamadasProtegidas += 1
    return resposta({}, 401)
  }
  const pendente = cliente.api('/privado/')
  await new Promise(resolve => setImmediate(resolve))
  cliente.limparTokens()
  renovar(resposta({ access: 'novo', refresh: 'novo-refresh' }))
  await assert.rejects(pendente, erro => erro.sessaoEncerrada)
  assert.equal(valores.size, 0)
  assert.equal(chamadasProtegidas, 1)
  assert.deepEqual(redirecionamentos, [])
})

test('refresh antigo não apaga uma sessão iniciada depois do logout', async () => {
  iniciarSessao()
  let renovar
  globalThis.fetch = async url => {
    if (url.endsWith('/auth/renovar/')) return new Promise(resolve => { renovar = resolve })
    return resposta({}, 401)
  }
  const pendente = cliente.api('/privado/')
  await new Promise(resolve => setImmediate(resolve))
  cliente.limparTokens()
  valores.set('access', 'outra-sessao')
  valores.set('refresh', 'outro-refresh')
  renovar(resposta({}, 401))
  await assert.rejects(pendente, erro => erro.sessaoEncerrada)
  assert.equal(valores.get('access'), 'outra-sessao')
  assert.equal(valores.get('refresh'), 'outro-refresh')
  assert.deepEqual(redirecionamentos, [])
})

test('refresh inválido encerra a sessão; erro de rede não apaga tokens', async () => {
  iniciarSessao()
  globalThis.fetch = async () => resposta({}, 401)
  await assert.rejects(cliente.api('/privado/'))
  assert.equal(valores.size, 0)
  assert.deepEqual(redirecionamentos, ['/login'])

  iniciarSessao()
  globalThis.fetch = async url => {
    if (url.endsWith('/auth/renovar/')) throw new Error('Rede indisponível')
    return resposta({}, 401)
  }
  await assert.rejects(cliente.api('/privado/'), /Rede indisponível/)
  assert.equal(valores.get('access'), 'antigo')
  assert.equal(valores.get('refresh'), 'refresh')
})

test('indisponibilidade no refresh não é tratada como sessão inválida', async () => {
  iniciarSessao()
  globalThis.fetch = async url => url.endsWith('/auth/renovar/')
    ? resposta({ detail: 'Tente novamente.' }, 503)
    : resposta({}, 401)
  await assert.rejects(cliente.api('/privado/'), erro => erro.status === 503)
  assert.equal(valores.get('refresh'), 'refresh')
  assert.deepEqual(redirecionamentos, [])
})

test('erro de login não é confundido com sessão expirada', async () => {
  globalThis.fetch = async () => resposta({ detail: 'Inválido' }, 401)
  await assert.rejects(
    cliente.api('/auth/login/', { method: 'POST', autenticacao: false, body: {} }),
    erro => cliente.mensagemDeErro(erro) === 'E-mail ou senha inválidos.',
  )
  assert.equal(cliente.mensagemDeErro({ status: 401 }), 'Sua sessão expirou. Entre novamente.')
  assert.match(cliente.mensagemDeErro({ status: 503, dados: { detail: 'O banco está ocupado. Tente novamente.' } }), /banco está ocupado/)
  assert.match(cliente.mensagemDeErro({ status: 400, dados: { vagas: ['Sem vagas.'] } }), /Sem vagas/)
})

test('lista malformada não é interpretada como resultado vazio', async () => {
  globalThis.fetch = async () => resposta({ count: 10 })
  await assert.rejects(cliente.buscarTodas('/atividades/'), /interpretar a lista/)
})

test('datas preservam o instante original e convertem a entrada local', () => {
  const anterior = process.env.TZ
  process.env.TZ = 'America/Sao_Paulo'
  const original = '2031-02-01T10:15:37-03:00'
  const exibida = formatos.dataParaFormulario(original)
  assert.equal(exibida, '2031-02-01T10:15')
  assert.equal(formatos.dataParaApi(exibida, original), original)
  assert.equal(formatos.dataParaApi('2031-02-01T11:30'), '2031-02-01T14:30:00.000Z')
  process.env.TZ = 'UTC'
  assert.equal(formatos.dataParaFormulario(original), '2031-02-01T13:15')
  assert.equal(formatos.dataParaApi('2031-02-01T11:30'), '2031-02-01T11:30:00.000Z')
  if (anterior === undefined) delete process.env.TZ
  else process.env.TZ = anterior
})

test('cartões resumidos não inventam palestrantes nem vagas', () => {
  const base = { id: 1, titulo: 'Atividade', tipo: 'palestra', local: 'Sala', inicio: '2031-02-01T10:00:00-03:00', fim: '2031-02-01T11:00:00-03:00' }
  const renderizar = atividade => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(CartaoAtividade, { atividade })))
  const resumido = renderizar(base)
  assert.doesNotMatch(resumido, /Esgotada|Palestrantes a confirmar/)
  assert.match(renderizar({ ...base, palestrantes: [], vagas_restantes: 0 }), /Palestrantes a confirmar/)
  assert.match(renderizar({ ...base, palestrantes: [{ nome: 'Ana' }], vagas_restantes: 2 }), /Ana/)
  assert.match(renderizar({ ...base, palestrantes: [], vagas_restantes: 0 }), /Esgotada/)
})

test('painel conta pessoas únicas, inscrições e disponibilidade sem alterar a programação', () => {
  const atividades = [
    { id: 1, inicio: '2031-02-03T10:00:00Z', vagas_restantes: 0 },
    { id: 2, inicio: '2031-02-02T10:00:00Z', vagas_restantes: 2 },
    { id: 3, inicio: '2031-01-30T10:00:00Z', vagas_restantes: 1 },
  ]
  const inscricoes = [
    { participante: { id: 1 }, status: 'inscrito' },
    { participante: { id: 1 }, status: 'cancelado' },
    { participante: { id: 2 }, status: 'presente' },
  ]
  const resumo = painel.resumirAtividades(atividades, new Date('2031-02-01T00:00:00Z'))
  assert.equal(resumo.total, 3)
  assert.equal(resumo.comVagas, 2)
  assert.equal(resumo.esgotadas, 1)
  assert.deepEqual(resumo.proximas.map(item => item.id), [2, 1])
  assert.deepEqual(atividades.map(item => item.id), [1, 2, 3])
  assert.deepEqual(painel.resumirInscricoes(inscricoes), { total: 3, participantes: 2 })
})

test('painel vazio apresenta contagens reais iguais a zero', () => {
  const resumo = painel.resumirAtividades([], new Date('2031-02-01T00:00:00Z'))
  assert.equal(resumo.total, 0)
  assert.equal(resumo.comVagas, 0)
  assert.equal(resumo.esgotadas, 0)
  assert.deepEqual(resumo.proximas, [])
  assert.deepEqual(painel.resumirInscricoes([]), { total: 0, participantes: 0 })
})
