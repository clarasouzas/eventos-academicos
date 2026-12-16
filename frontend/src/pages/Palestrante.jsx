import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Carregando from '../components/Carregando.jsx'
import CartaoAtividade from '../components/CartaoAtividade.jsx'
import Erro from '../components/Erro.jsx'
import Vazio from '../components/Vazio.jsx'
import { useApi } from '../hooks/useApi.js'
import { imagemUrl } from '../formatos.js'

export default function PalestranteDetalhe() {
  const { id } = useParams()
  const { dados, erro, carregando, recarregar } = useApi(`/palestrantes/${id}/`)

  if (carregando) return <div className="container pagina"><Carregando /></div>
  if (erro) return <div className="container pagina"><Erro erro={erro} tentarNovamente={recarregar} /></div>
  if (!dados) return null

  return (
    <div className="container pagina">
      <Link className="voltar" to="/palestrantes"><ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" /> Todos os palestrantes</Link>
      <section className="perfil-palestrante">
        {dados.foto ? <img src={imagemUrl(dados.foto)} alt={dados.nome} /> : <div className="foto-vazia foto-perfil">{dados.nome.slice(0, 1)}</div>}
        <div>
          <span className="sobretitulo texto-verde">PALESTRANTE</span>
          <h1>{dados.nome}</h1>
          <p className="texto-destaque">{dados.instituicao || 'Convidado(a)'}</p>
          <p>{dados.minibio || 'Biografia em breve.'}</p>
        </div>
      </section>
      <section className="secao-atividades-palestrante">
        <h2>Atividades na programação</h2>
        {dados.atividades.length === 0 ? <Vazio>As atividades serão divulgadas em breve.</Vazio> : (
          <div className="lista-atividades">
            {dados.atividades.map(atividade => <CartaoAtividade atividade={atividade} key={atividade.id} />)}
          </div>
        )}
      </section>
    </div>
  )
}
