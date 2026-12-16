export default function PageHeader({ titulo, descricao, secao, children }) {
  return (
    <div className="cabecalho-pagina">
      <div>
        {secao && <span className="sobretitulo texto-verde">{secao}</span>}
        <h1>{titulo}</h1>
        {descricao && <p>{descricao}</p>}
      </div>
      {children}
    </div>
  )
}
