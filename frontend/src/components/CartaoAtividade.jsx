import { Link } from 'react-router-dom'
import { ArrowRight, MapPin } from 'lucide-react'
import { dataLocal, horario, imagemUrl, tipoLegivel } from '../formatos.js'

export default function CartaoAtividade({ atividade, inscrita = false }) {
  return (
    <article className="cartao-atividade">
      <div className="cartao-hora">
        <span>{horario(atividade.inicio)}</span>
        <span className="linha-tempo" />
        <span>{horario(atividade.fim)}</span>
      </div>
      <div className="cartao-corpo">
        <div className="cartao-etiquetas">
          <span className="etiqueta">{tipoLegivel(atividade.tipo)}</span>
          {inscrita && <span className="etiqueta etiqueta-verde">Na sua agenda</span>}
        </div>
        {atividade.imagem && <img className="cartao-imagem" src={imagemUrl(atividade.imagem)} alt="" />}
        <h3><Link to={`/atividades/${atividade.id}`}>{atividade.titulo}</Link></h3>
        {Array.isArray(atividade.palestrantes) && (
          <p className="cartao-meta">
            {atividade.palestrantes.map(p => p.nome).join(', ') || 'Palestrantes a confirmar'}
          </p>
        )}
        <div className="cartao-rodape">
          <span className="cartao-local"><MapPin size={15} strokeWidth={1.8} aria-hidden="true" /> {atividade.local} · {dataLocal(atividade.inicio, { day: 'numeric', month: 'short' })}</span>
          {typeof atividade.vagas_restantes === 'number' && (
            <span className={atividade.vagas_restantes > 0 ? 'vagas' : 'vagas esgotadas'}>
              {atividade.vagas_restantes > 0 ? `${atividade.vagas_restantes} vagas` : 'Esgotada'}
            </span>
          )}
        </div>
        <Link className="cartao-acao" to={`/atividades/${atividade.id}`}>Ver detalhes <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" /></Link>
      </div>
    </article>
  )
}
