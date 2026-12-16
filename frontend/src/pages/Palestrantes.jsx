import CartaoPalestrante from '../components/CartaoPalestrante.jsx'
import Carregando from '../components/Carregando.jsx'
import Erro from '../components/Erro.jsx'
import Vazio from '../components/Vazio.jsx'
import { usePaginado } from '../hooks/useApi.js'

export default function Palestrantes() {
  const { itens, erro, carregando, temMais, carregarMais, recarregar } =
    usePaginado('/palestrantes/?ordering=nome')

  return (
    <div className="container pagina">
      <div className="cabecalho-pagina">
        <div>
          <span className="sobretitulo texto-verde">QUEM FAZ ACONTECER</span>
          <h1>Ideias que inspiram.</h1>
          <p>Conheça as pessoas que vão compartilhar conhecimento com você.</p>
        </div>
      </div>
      {carregando && itens.length === 0 && <Carregando texto="Buscando palestrantes..." />}
      {erro && <Erro erro={erro} tentarNovamente={recarregar} />}
      {!carregando && !erro && itens.length === 0 && <Vazio>Palestrantes em breve.</Vazio>}
      <div className="grade-palestrantes">
        {itens.map(palestrante => <CartaoPalestrante key={palestrante.id} palestrante={palestrante} />)}
      </div>
      {temMais && <div className="centralizado"><button className="botao botao-contorno" onClick={carregarMais} type="button">Carregar mais</button></div>}
    </div>
  )
}
