export default function Carregando({ texto = 'Carregando...' }) {
  return (
    <div className="estado carregando" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{texto}</span>
    </div>
  )
}
