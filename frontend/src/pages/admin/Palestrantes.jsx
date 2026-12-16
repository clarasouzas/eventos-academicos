import { Link, useLocation } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { api } from '../../api/client.js'
import { useState } from 'react'
import Carregando from '../../components/Carregando.jsx'
import Erro from '../../components/Erro.jsx'
import PageHeader from '../../components/PageHeader.jsx'
import Vazio from '../../components/Vazio.jsx'
import { usePaginado } from '../../hooks/useApi.js'
import { imagemUrl } from '../../formatos.js'

export default function AdminPalestrantes() {
  const { itens, erro, carregando, temMais, carregarMais, recarregar } =
    usePaginado('/palestrantes/?ordering=nome')
  const [erroAcao, setErroAcao] = useState(null)
  const location = useLocation()

  async function excluir(palestrante) {
    if (!window.confirm(`Excluir ${palestrante.nome}?`)) return
    setErroAcao(null)
    try {
      await api(`/palestrantes/${palestrante.id}/`, { method: 'DELETE' })
      recarregar()
    } catch (falha) {
      setErroAcao(falha)
    }
  }

  return (
    <div className="container pagina">
      <PageHeader secao="ADMINISTRAÇÃO" titulo="Palestrantes." descricao="Gerencie quem compartilha conhecimento no evento.">
        <Link className="botao botao-primario" to="/admin/palestrantes/novo"><Plus size={18} strokeWidth={1.8} aria-hidden="true" /> Novo palestrante</Link>
      </PageHeader>
      {carregando && itens.length === 0 && <Carregando />}
      {erro && <Erro erro={erro} tentarNovamente={recarregar} />}
      {location.state?.sucesso && <div className="alerta alerta-sucesso" role="status">{location.state.sucesso}</div>}
      {erroAcao && <Erro erro={erroAcao} />}
      {!carregando && !erro && itens.length === 0 && <Vazio>Cadastre o primeiro palestrante.</Vazio>}
      <div className="lista-admin-palestrantes">
        {itens.map(palestrante => (
          <article className="linha-palestrante" key={palestrante.id}>
            {palestrante.foto ? <img src={imagemUrl(palestrante.foto)} alt="" /> : <div className="foto-vazia">{palestrante.nome.slice(0, 1)}</div>}
            <div className="linha-palestrante-info"><strong>{palestrante.nome}</strong><span>{palestrante.instituicao || 'Instituição não informada'}</span></div>
            <div className="acoes-tabela">
              <Link to={`/admin/palestrantes/${palestrante.id}/editar`}>Editar</Link>
              <button className="link-perigo" onClick={() => excluir(palestrante)} type="button">Excluir</button>
            </div>
          </article>
        ))}
      </div>
      {temMais && <div className="centralizado"><button className="botao botao-contorno" disabled={carregando} onClick={carregarMais} type="button">Carregar mais</button></div>}
    </div>
  )
}
