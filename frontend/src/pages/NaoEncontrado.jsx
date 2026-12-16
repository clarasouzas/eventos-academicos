import { Link } from 'react-router-dom'

export default function NaoEncontrado() {
  return (
    <div className="container pagina pagina-vazia">
      <span className="sobretitulo texto-verde">ERRO 404</span>
      <h1>Este caminho não está na programação.</h1>
      <p>Confira o endereço ou volte para a programação do evento.</p>
      <Link className="botao botao-primario" to="/programacao">Ir para programação</Link>
    </div>
  )
}
