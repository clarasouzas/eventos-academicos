export default function CampoErro({ erro }) {
  if (!erro) return null
  const mensagens = Array.isArray(erro) ? erro : [erro]
  return <span className="erro-campo">{mensagens.join(' ')}</span>
}
