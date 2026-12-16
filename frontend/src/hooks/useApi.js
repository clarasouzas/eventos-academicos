import { useCallback, useEffect, useState } from 'react'
import { api, buscarTodas } from '../api/client.js'

export function useApi(caminho, habilitado = true, buscar = api) {
  const [tentativa, setTentativa] = useState(0)
  const [resposta, setResposta] = useState({
    caminho: null,
    dados: null,
    erro: null,
  })

  useEffect(() => {
    if (!habilitado || !caminho) {
      setResposta({ caminho, dados: null, erro: null })
      return undefined
    }

    let ativo = true
    setResposta({ caminho, dados: null, erro: null })
    buscar(caminho)
      .then(dados => {
        if (ativo) setResposta({ caminho, dados, erro: null })
      })
      .catch(erro => {
        if (ativo) setResposta({ caminho, dados: null, erro })
      })
    return () => {
      ativo = false
    }
  }, [caminho, habilitado, tentativa, buscar])

  const recarregar = useCallback(() => setTentativa(valor => valor + 1), [])
  const atual = resposta.caminho === caminho
  return {
    dados: atual ? resposta.dados : null,
    erro: atual ? resposta.erro : null,
    carregando: habilitado && (!atual || (!resposta.dados && !resposta.erro)),
    recarregar,
  }
}

export function usePaginado(caminho) {
  const [itens, setItens] = useState([])
  const [proxima, setProxima] = useState(null)
  const [erro, setErro] = useState(null)
  const [carregando, setCarregando] = useState(Boolean(caminho))
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    setCarregando(Boolean(caminho))
    setErro(null)
    if (!caminho) {
      setItens([])
      setProxima(null)
      return () => {
        ativo = false
      }
    }

    api(caminho)
      .then(pagina => {
        if (!ativo) return
        setItens(pagina.results)
        setProxima(pagina.next)
      })
      .catch(falha => {
        if (ativo) setErro(falha)
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [caminho, tentativa])

  async function carregarMais() {
    if (!proxima || carregando) return
    setCarregando(true)
    setErro(null)
    try {
      const pagina = await api(proxima)
      setItens(atuais => [...atuais, ...pagina.results])
      setProxima(pagina.next)
    } catch (falha) {
      setErro(falha)
    } finally {
      setCarregando(false)
    }
  }

  const recarregar = useCallback(() => setTentativa(valor => valor + 1), [])
  return {
    itens,
    erro,
    carregando,
    temMais: Boolean(proxima),
    carregarMais,
    recarregar,
  }
}

export function useListaCompleta(caminho, habilitado = true) {
  return useApi(caminho, habilitado, buscarTodas)
}
