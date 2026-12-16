import { mensagemDeErro } from '../api/client.js'

export default function Erro({ erro, tentarNovamente }) {
  return (
    <div className="alerta alerta-erro" role="alert">
      <span>{mensagemDeErro(erro)}</span>
      {tentarNovamente && (
        <button className="botao botao-texto" onClick={tentarNovamente} type="button">
          Tentar novamente
        </button>
      )}
    </div>
  )
}
