import { Inbox } from 'lucide-react'

export default function Vazio({ children }) {
  return <div className="estado vazio"><Inbox size={24} strokeWidth={1.8} aria-hidden="true" /><span>{children}</span></div>
}
