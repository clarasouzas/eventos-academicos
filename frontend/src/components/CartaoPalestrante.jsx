import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { imagemUrl } from '../formatos.js'

export default function CartaoPalestrante({ palestrante }) {
  return (
    <Link className="cartao-palestrante" to={`/palestrantes/${palestrante.id}`}>
      {palestrante.foto ? (
        <img src={imagemUrl(palestrante.foto)} alt="" />
      ) : (
        <div className="foto-vazia" aria-hidden="true">
          {palestrante.nome?.slice(0, 1)}
        </div>
      )}
      <div>
        <h3>{palestrante.nome}</h3>
        <p>{palestrante.instituicao || 'Convidado(a)'}</p>
      </div>
      <ArrowUpRight className="seta-cartao" size={19} strokeWidth={1.8} aria-hidden="true" />
    </Link>
  )
}
