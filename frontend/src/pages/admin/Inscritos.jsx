import { useParams } from 'react-router-dom'
import { useState } from 'react'
import { api } from '../../api/client.js'
import Carregando from '../../components/Carregando.jsx'
import Erro from '../../components/Erro.jsx'
import Vazio from '../../components/Vazio.jsx'
import { useApi } from '../../hooks/useApi.js'
import { dataLocal, horario } from '../../formatos.js'

export default function AdminInscritos() {
  const { id } = useParams()
  const atividade = useApi(`/atividades/${id}/`)
  const [tentativa, setTentativa] = useState(0)
  const [erroAcao, setErroAcao] = useState(null)
  const [sucesso, setSucesso] = useState('')
  const [enviando, setEnviando] = useState(null)
  const inscritos = useApi(`/atividades/${id}/inscritos/?page=${tentativa + 1}`)
  const dados = atividade.dados
  const inicio = dados && new Date(dados.inicio) <= new Date()

  async function registrar(inscricao, presente) {
    setErroAcao(null)
    setSucesso('')
    setEnviando(inscricao.id)
    try {
      await api(`/inscricoes/${inscricao.id}/presenca/`, {
        method: 'POST',
        body: { presente },
      })
      setSucesso(`Presença registrada como ${presente ? 'presente' : 'ausente'}.`)
      inscritos.recarregar()
    } catch (falha) {
      setErroAcao(falha)
    } finally {
      setEnviando(null)
    }
  }

  if (atividade.carregando || inscritos.carregando) return <div className="container pagina"><Carregando /></div>
  if (atividade.erro) return <div className="container pagina"><Erro erro={atividade.erro} tentarNovamente={atividade.recarregar} /></div>

  return (
    <div className="container pagina">
      <div className="cabecalho-pagina">
        <div><span className="sobretitulo texto-verde">CONTROLE DE PRESENÇA</span><h1>{dados?.titulo}</h1><p>{dataLocal(dados?.inicio)} · {horario(dados?.inicio)} — {horario(dados?.fim)}</p></div>
      </div>
      {!inicio && <div className="alerta alerta-neutra">O registro de presença será liberado após o início da atividade.</div>}
      {sucesso && <div className="alerta alerta-sucesso" role="status">{sucesso}</div>}
      {erroAcao && <Erro erro={erroAcao} />}
      {inscritos.erro && <Erro erro={inscritos.erro} tentarNovamente={inscritos.recarregar} />}
      {!inscritos.erro && inscritos.dados?.results?.length === 0 && <Vazio>Ninguém inscrito</Vazio>}
      {inscritos.dados?.results?.length > 0 && (
        <div className="tabela-conteiner">
          <table>
            <thead><tr><th>Participante</th><th>E-mail</th><th>Status</th><th>Presença</th></tr></thead>
            <tbody>
              {inscritos.dados.results.map(inscricao => (
                <tr key={inscricao.id}>
                  <td>{inscricao.nome}</td><td>{inscricao.email}</td>
                  <td><span className={`status status-${inscricao.status}`}>{inscricao.status}</span></td>
                  <td className="acoes-tabela">
                    {inscricao.status === 'inscrito' && (
                      <>
                        <button className="botao botao-pequeno botao-primario" disabled={!inicio || enviando === inscricao.id} onClick={() => registrar(inscricao, true)} type="button">Presente</button>
                        <button className="botao botao-pequeno botao-contorno" disabled={!inicio || enviando === inscricao.id} onClick={() => registrar(inscricao, false)} type="button">Ausente</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!inscritos.erro && inscritos.dados && (
        <nav className="paginacao" aria-label="Páginas de inscritos">
          <button className="botao botao-contorno botao-pequeno" disabled={!inscritos.dados.previous} onClick={() => setTentativa(valor => valor - 1)} type="button">Anterior</button>
          <span>Página {tentativa + 1}</span>
          <button className="botao botao-contorno botao-pequeno" disabled={!inscritos.dados.next} onClick={() => setTentativa(valor => valor + 1)} type="button">Próxima</button>
        </nav>
      )}
    </div>
  )
}
