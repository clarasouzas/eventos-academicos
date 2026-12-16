import { Link, useLocation } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../api/client.js'
import Carregando from '../../components/Carregando.jsx'
import Erro from '../../components/Erro.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import Vazio from '../../components/Vazio.jsx'
import { usePaginado } from '../../hooks/useApi.js'
import { dataLocal, horario, tipoLegivel } from '../../formatos.js'

export default function AdminAtividades() {
  const { itens, erro, carregando, temMais, carregarMais, recarregar } =
    usePaginado('/atividades/?ordering=inicio')
  const [erroAcao, setErroAcao] = useState(null)
  const location = useLocation()

  async function excluir(atividade) {
    if (!window.confirm(`Excluir "${atividade.titulo}"?`)) return
    setErroAcao(null)
    try {
      await api(`/atividades/${atividade.id}/`, { method: 'DELETE' })
      recarregar()
    } catch (falha) {
      setErroAcao(falha)
    }
  }

  return (
    <div className="container pagina">
      <PageHeader secao="ADMINISTRAÇÃO" titulo="Atividades." descricao="Organize a programação e acompanhe as inscrições.">
        <Link className="botao botao-primario" to="/admin/atividades/nova"><Plus size={18} strokeWidth={1.8} aria-hidden="true" /> Nova atividade</Link>
      </PageHeader>
      {carregando && itens.length === 0 && <Carregando />}
      {erro && <Erro erro={erro} tentarNovamente={recarregar} />}
      {location.state?.sucesso && <div className="alerta alerta-sucesso" role="status">{location.state.sucesso}</div>}
      {erroAcao && <Erro erro={erroAcao} />}
      {!carregando && !erro && itens.length === 0 && <Vazio>Cadastre a primeira atividade.</Vazio>}
      {itens.length > 0 && (
        <div className="tabela-conteiner">
          <table>
            <thead><tr><th>Atividade</th><th>Data e horário</th><th>Local</th><th>Vagas</th><th>Ações</th></tr></thead>
            <tbody>
              {itens.map(atividade => (
                <tr key={atividade.id}>
                  <td><strong>{atividade.titulo}</strong><small>{tipoLegivel(atividade.tipo)}</small></td>
                  <td>{dataLocal(atividade.inicio)}<small>{horario(atividade.inicio)} — {horario(atividade.fim)}</small></td>
                  <td>{atividade.local}</td>
                  <td>{atividade.vagas - atividade.vagas_restantes}/{atividade.vagas}</td>
                  <td className="acoes-tabela">
                    <Link to={`/admin/atividades/${atividade.id}/inscritos`}>Inscritos</Link>
                    <Link to={`/admin/atividades/${atividade.id}/editar`}>Editar</Link>
                    <button className="link-perigo" onClick={() => excluir(atividade)} type="button">Excluir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {temMais && <div className="centralizado"><button className="botao botao-contorno" disabled={carregando} onClick={carregarMais} type="button">Carregar mais</button></div>}
    </div>
  )
}
