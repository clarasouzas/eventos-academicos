import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'

export default function AlternarTema() {
  const [tema, setTema] = useState(() => document.documentElement.dataset.tema === 'claro' ? 'claro' : 'escuro')
  const proximo = tema === 'escuro' ? 'claro' : 'escuro'
  const Icone = tema === 'escuro' ? Sun : Moon

  function alternar() {
    document.documentElement.dataset.tema = proximo
    setTema(proximo)
    try {
      localStorage.setItem('acade-tema', proximo)
    } catch (erro) {
      console.warn('Não foi possível salvar a preferência de tema.', erro)
    }
  }

  return (
    <button className="alternar-tema" type="button" onClick={alternar} aria-label={`Ativar tema ${proximo}`} title={`Ativar tema ${proximo}`}>
      <Icone size={19} strokeWidth={1.8} aria-hidden="true" />
    </button>
  )
}
