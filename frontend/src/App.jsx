import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './AuthContext.js'
import Carregando from './components/Carregando.jsx'
import Erro from './components/Erro.jsx'
import Layout from './components/Layout.jsx'
import AlterarSenha from './pages/AlterarSenha.jsx'
import Agenda from './pages/Agenda.jsx'
import AdminAtividades from './pages/admin/Atividades.jsx'
import AdminAtividadeForm from './pages/admin/AtividadeForm.jsx'
import AdminInscritos from './pages/admin/Inscritos.jsx'
import AdminPalestranteForm from './pages/admin/PalestranteForm.jsx'
import AdminPalestrantes from './pages/admin/Palestrantes.jsx'
import AdminPainel from './pages/admin/Painel.jsx'
import Avaliar from './pages/Avaliar.jsx'
import Cadastro from './pages/Cadastro.jsx'
import Certificado from './pages/Certificado.jsx'
import Entrada from './pages/Entrada.jsx'
import Login from './pages/Login.jsx'
import NaoEncontrado from './pages/NaoEncontrado.jsx'
import Perfil from './pages/Perfil.jsx'
import Programacao from './pages/Programacao.jsx'
import AtividadeDetalhe from './pages/Atividade.jsx'
import PalestranteDetalhe from './pages/Palestrante.jsx'
import Palestrantes from './pages/Palestrantes.jsx'

function Protegida({ children, admin }) {
  const { usuario, carregando, erroSessao, recarregarSessao, sair } = useAuth()
  if (carregando) return <Carregando />
  if (!usuario && erroSessao) return (
    <div className="container pagina">
      <Erro erro={erroSessao} tentarNovamente={recarregarSessao} />
      <button className="botao botao-contorno" onClick={sair} type="button">Voltar para o login</button>
    </div>
  )
  if (!usuario) return <Navigate to="/login" replace />
  if (admin !== undefined && admin !== Boolean(usuario.is_staff)) {
    return <Navigate to={usuario.is_staff ? '/admin/atividades' : '/programacao'} replace />
  }
  return children
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Entrada />} />
        <Route path="programacao" element={<Programacao />} />
        <Route path="atividades/:id" element={<AtividadeDetalhe />} />
        <Route path="palestrantes" element={<Palestrantes />} />
        <Route path="palestrantes/:id" element={<PalestranteDetalhe />} />
        <Route path="login" element={<Login />} />
        <Route path="cadastro" element={<Cadastro />} />
        <Route path="agenda" element={<Protegida admin={false}><Agenda /></Protegida>} />
        <Route path="avaliar/:id" element={<Protegida admin={false}><Avaliar /></Protegida>} />
        <Route path="certificado" element={<Protegida admin={false}><Certificado /></Protegida>} />
        <Route path="perfil" element={<Protegida><Perfil /></Protegida>} />
        <Route path="alterar-senha" element={<Protegida><AlterarSenha /></Protegida>} />
        <Route path="admin/painel" element={<Protegida admin><AdminPainel /></Protegida>} />
        <Route path="admin/atividades" element={<Protegida admin><AdminAtividades /></Protegida>} />
        <Route path="admin/atividades/nova" element={<Protegida admin><AdminAtividadeForm /></Protegida>} />
        <Route path="admin/atividades/:id/editar" element={<Protegida admin><AdminAtividadeForm /></Protegida>} />
        <Route path="admin/atividades/:id/inscritos" element={<Protegida admin><AdminInscritos /></Protegida>} />
        <Route path="admin/palestrantes" element={<Protegida admin><AdminPalestrantes /></Protegida>} />
        <Route path="admin/palestrantes/novo" element={<Protegida admin><AdminPalestranteForm /></Protegida>} />
        <Route path="admin/palestrantes/:id/editar" element={<Protegida admin><AdminPalestranteForm /></Protegida>} />
        <Route path="404" element={<NaoEncontrado />} />
        <Route path="*" element={<NaoEncontrado />} />
      </Route>
    </Routes>
  )
}
