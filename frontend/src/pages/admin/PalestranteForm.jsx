import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { api } from '../../api/client.js'
import CampoErro from '../../components/CampoErro.jsx'
import Carregando from '../../components/Carregando.jsx'
import Erro from '../../components/Erro.jsx'
import { useApi } from '../../hooks/useApi.js'
import { imagemUrl } from '../../formatos.js'

export default function AdminPalestranteForm() {
  const { id } = useParams()
  const navegar = useNavigate()
  const existente = useApi(id ? `/palestrantes/${id}/` : null, Boolean(id))
  const [formulario, setFormulario] = useState({ nome: '', instituicao: '', minibio: '' })
  const [foto, setFoto] = useState(null)
  const [previewFoto, setPreviewFoto] = useState(null)
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (existente.dados) {
      setFormulario({
        nome: existente.dados.nome,
        instituicao: existente.dados.instituicao || '',
        minibio: existente.dados.minibio || '',
      })
    }
  }, [existente.dados])

  useEffect(() => {
    if (!foto) {
      setPreviewFoto(null)
      return undefined
    }
    const url = URL.createObjectURL(foto)
    setPreviewFoto(url)
    return () => URL.revokeObjectURL(url)
  }, [foto])

  function atualizar(evento) {
    setFormulario(atual => ({ ...atual, [evento.target.name]: evento.target.value }))
  }

  async function enviar(evento) {
    evento.preventDefault()
    setErro(null)
    setEnviando(true)
    const dados = new FormData()
    Object.entries(formulario).forEach(([campo, valor]) => dados.append(campo, valor))
    if (foto) dados.append('foto', foto)
    try {
      await api(id ? `/palestrantes/${id}/` : '/palestrantes/', {
        method: id ? 'PATCH' : 'POST',
        body: dados,
      })
      navegar('/admin/palestrantes', { state: { sucesso: id ? 'Palestrante atualizado.' : 'Palestrante cadastrado.' } })
    } catch (falha) {
      setErro(falha)
    } finally {
      setEnviando(false)
    }
  }

  if (id && existente.carregando) return <div className="container pagina"><Carregando /></div>
  if (id && existente.erro) return <div className="container pagina"><Erro erro={existente.erro} tentarNovamente={existente.recarregar} /></div>

  return (
    <div className="container pagina pagina-form-admin">
      <Link className="voltar" to="/admin/palestrantes"><ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" /> Palestrantes</Link>
      <div className="cabecalho-pagina"><div><span className="sobretitulo texto-verde">ADMINISTRAÇÃO</span><h1>{id ? 'Editar palestrante.' : 'Novo palestrante.'}</h1></div></div>
      {erro && <Erro erro={erro} />}
      <form className="formulario-admin" onSubmit={enviar}>
        <div className="form-secao campo-largo"><span>01</span><div><h2>Informações pessoais</h2><p>Apresente o palestrante para os participantes.</p></div></div>
        <label className="campo campo-largo">Nome<input maxLength="100" name="nome" onChange={atualizar} required value={formulario.nome} /><CampoErro erro={erro?.dados?.nome} /></label>
        <label className="campo">Instituição<input maxLength="100" name="instituicao" onChange={atualizar} value={formulario.instituicao} /><CampoErro erro={erro?.dados?.instituicao} /></label>
        <label className="campo campo-largo">Minibio<textarea name="minibio" onChange={atualizar} rows="5" value={formulario.minibio} /><CampoErro erro={erro?.dados?.minibio} /></label>
        <div className="form-secao campo-largo"><span>02</span><div><h2>Foto</h2><p>Uma imagem para o perfil do palestrante.</p></div></div>
        <label className="campo campo-largo">Foto<input accept="image/*" onChange={evento => setFoto(evento.target.files?.[0] || null)} type="file" /><CampoErro erro={erro?.dados?.foto} /></label>
        {(previewFoto || existente.dados?.foto) && <img className="miniatura-form" src={previewFoto || imagemUrl(existente.dados.foto)} alt={previewFoto ? 'Pré-visualização da nova foto' : 'Foto atual do palestrante'} />}
        <div className="acoes-form campo-largo">
          <Link className="botao botao-contorno" to="/admin/palestrantes">Cancelar</Link>
          <button className="botao botao-primario" disabled={enviando} type="submit">{enviando ? 'Salvando...' : 'Salvar palestrante'}</button>
        </div>
      </form>
    </div>
  )
}
