import { useApi } from '../hooks/useApi.js'
import Carregando from '../components/Carregando.jsx'
import Erro from '../components/Erro.jsx'
import Vazio from '../components/Vazio.jsx'
import { dataLocal, tipoLegivel } from '../formatos.js'
import Marca from '../components/Marca.jsx'

export default function Certificado() {
  const { dados, erro, carregando, recarregar } = useApi('/inscricoes/certificado/')

  if (carregando) return <div className="container pagina"><Carregando texto="Preparando seu certificado..." /></div>
  if (erro) return <div className="container pagina"><Erro erro={erro} tentarNovamente={recarregar} /></div>
  if (!dados?.atividades?.length) return <div className="container pagina"><Vazio>Nenhuma presença registrada ainda.</Vazio></div>

  return (
    <div className="container pagina">
      <div className="certificado-acoes">
        <div><span className="sobretitulo texto-verde">SUA PARTICIPAÇÃO</span><h1>Certificado de atividades.</h1></div>
        <button className="botao botao-primario" onClick={() => window.print()} type="button">Imprimir certificado</button>
      </div>
      <article className="certificado">
        <div className="certificado-borda">
          <div className="marca marca-certificado"><Marca /></div>
          <span className="sobretitulo texto-verde">EXPERIÊNCIAS ACADÊMICAS</span>
          <h2>Certificado de participação</h2>
          <p>Certificamos que</p>
          <h3>{dados.participante}</h3>
          <p>participou das seguintes atividades acadêmicas:</p>
          <ul>
            {dados.atividades.map((atividade, indice) => (
              <li key={`${atividade.titulo}-${indice}`}>
                <span><strong>{atividade.titulo}</strong><small>{tipoLegivel(atividade.tipo)} · {dataLocal(atividade.inicio, { day: 'numeric', month: 'long', year: 'numeric' })}</small></span>
                <span>{atividade.carga_horaria}h</span>
              </li>
            ))}
          </ul>
          <div className="certificado-total"><span>Carga horária total</span><strong>{dados.carga_horaria_total} horas</strong></div>
          <span className="certificado-rodape">Gerado pela plataforma acadê.</span>
        </div>
      </article>
    </div>
  )
}
