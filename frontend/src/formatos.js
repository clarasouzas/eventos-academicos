export function dataLocal(valor, opcoes = {}) {
  if (!valor) return ''
  return new Intl.DateTimeFormat('pt-BR', opcoes).format(new Date(valor))
}

export function horario(valor) {
  return dataLocal(valor, { hour: '2-digit', minute: '2-digit' })
}

export function dataParaFormulario(valor) {
  if (!valor) return ''
  const data = new Date(valor)
  const dois = numero => String(numero).padStart(2, '0')
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}T${dois(data.getHours())}:${dois(data.getMinutes())}`
}

export function dataParaApi(valor, original) {
  if (original && valor === dataParaFormulario(original)) return original
  return new Date(valor).toISOString()
}

export function tipoLegivel(tipo) {
  return {
    palestra: 'Palestra',
    minicurso: 'Minicurso',
    oficina: 'Oficina',
    mesa_redonda: 'Mesa-redonda',
  }[tipo] || tipo
}

export function imagemUrl(caminho) {
  if (!caminho) return ''
  if (caminho.startsWith('http')) return caminho
  const base = import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, '')
  return base ? new URL(caminho, `${base}/`).toString() : caminho
}
