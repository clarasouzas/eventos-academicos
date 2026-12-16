import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'

export default function Entrada() {
  return (
    <div className="pagina-inicial">
      <section className="hero">
        <div className="container hero-grade">
          <div className="hero-texto">
            <span className="sobretitulo">ACADÊ · CONHECIMENTO EM MOVIMENTO</span>
            <h1>Conhecimento feito <em>para encontrar.</em></h1>
            <p>
              Explore atividades, conheça quem compartilha ideias e organize
              sua participação em um só lugar.
            </p>
            <div className="hero-acoes">
              <Link className="botao botao-claro" to="/programacao">
                Explorar programação <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
              <Link className="botao botao-transparente" to="/palestrantes">
                Conhecer palestrantes
              </Link>
            </div>
          </div>
          <div className="hero-composicao">
            <span className="hero-indice">COMECE POR AQUI <ArrowUpRight size={18} strokeWidth={1.8} aria-hidden="true" /></span>
            <Link to="/programacao"><span>01 / PROGRAMAÇÃO</span><strong>Encontre uma atividade</strong><ArrowUpRight size={19} strokeWidth={1.8} aria-hidden="true" /></Link>
            <Link to="/palestrantes"><span>02 / PESSOAS</span><strong>Conheça os palestrantes</strong><ArrowUpRight size={19} strokeWidth={1.8} aria-hidden="true" /></Link>
            <p>Ideias se encontram aqui.</p>
          </div>
        </div>
      </section>
      <section className="container chamada">
        <div>
          <span className="sobretitulo texto-verde">SUA PRÓXIMA DESCOBERTA</span>
          <h2>Uma agenda com a sua cara.</h2>
        </div>
        <p>Escolha as atividades que fazem sentido para você e monte uma experiência de aprendizado única.</p>
      </section>
      <section className="container passos">
        <article><span>01</span><h3>Descubra</h3><p>Explore a programação e encontre temas que despertam sua curiosidade.</p></article>
        <article><span>02</span><h3>Participe</h3><p>Reserve sua vaga em palestras, minicursos, oficinas e mesas-redondas.</p></article>
        <article><span>03</span><h3>Compartilhe</h3><p>Viva o evento, registre suas horas e continue a conversa.</p></article>
      </section>
    </div>
  )
}
