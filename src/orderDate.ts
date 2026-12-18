export function formatOrderDate(value:string) {
  const date=new Date(value)
  return `${date.toLocaleDateString('pt-BR')} - ${date.toLocaleTimeString('pt-BR')}`
}
