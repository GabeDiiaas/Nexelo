type PixCompany = { chave_pix: string; nome_fantasia: string; razao_social: string; cidade: string }

const byteLength = (value: string) => new TextEncoder().encode(value).length

export function pixField(id: string, value: string) { 
  const length = byteLength(value)
  if (!/^\d{2}$/.test(id) || length > 99) throw new Error(`Campo PIX ${id} possui tamanho inválido.`)
  return `${id}${String(length).padStart(2, '0')}${value}`
}

function merchantText(value: string, fallback: string, maxLength: number) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/[^A-Z0-9 $%*+\-./:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength) || fallback
}

export function validatePixKey(rawKey: string) {
  const key = rawKey.trim()
  if (!key) return 'Cadastre uma chave Pix nas configurações da empresa.'
  if (byteLength(key) > 77) return 'A chave Pix ultrapassa o limite de 77 caracteres do BR Code.'
  if (/^\d{11}$/.test(key) || /^\d{14}$/.test(key)) return ''
  if (/^\+[1-9]\d{7,14}$/.test(key)) return ''
  if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(key)) return ''
  if (/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(key)) return ''
  return 'A chave Pix deve ser CPF, CNPJ, telefone com código do país, e-mail ou chave aleatória válida.'
}

export function pixCrc16(value: string) {
  let crc = 0xFFFF
  for (const byte of new TextEncoder().encode(value)) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit += 1) crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1
    crc &= 0xFFFF
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

function parseTlv(value: string) {
  const fields = new Map<string, string>()
  let offset = 0
  while (offset < value.length) {
    if (offset + 4 > value.length) throw new Error('Campo EMV incompleto.')
    const id = value.slice(offset, offset + 2), lengthText = value.slice(offset + 2, offset + 4)
    if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(lengthText)) throw new Error('Identificador ou tamanho EMV inválido.')
    const length = Number(lengthText), start = offset + 4, end = start + length
    if (end > value.length) throw new Error(`Tamanho inválido no campo EMV ${id}.`)
    if (fields.has(id)) throw new Error(`Campo EMV ${id} duplicado.`)
    fields.set(id, value.slice(start, end));offset = end
  }
  return fields
}

export function validatePixPayload(payload: string) {
  try {
    if (!payload.startsWith('000201')) return 'O payload PIX deve começar com 000201.'
    if (!/6304[0-9A-F]{4}$/.test(payload)) return 'O payload PIX não possui um CRC16 válido no final.'
    const expectedCrc = pixCrc16(payload.slice(0, -4))
    if (payload.slice(-4) !== expectedCrc) return 'O CRC16 do payload PIX está incorreto.'
    const fields = parseTlv(payload)
    if (fields.get('00') !== '01') return 'Indicador de formato PIX inválido.'
    const merchantAccount = fields.get('26')
    if (!merchantAccount) return 'O identificador da conta PIX não foi informado.'
    const accountFields = parseTlv(merchantAccount)
    if (accountFields.get('00') !== 'br.gov.bcb.pix') return 'O identificador do arranjo PIX está inválido.'
    if (validatePixKey(accountFields.get('01') || '')) return 'A chave contida no payload PIX é inválida.'
    if (fields.get('52') !== '0000' || fields.get('53') !== '986' || fields.get('58') !== 'BR') return 'Moeda, país ou categoria do payload PIX estão inválidos.'
    if (!fields.get('59') || !fields.get('60')) return 'Nome ou cidade do recebedor não foram informados.'
    if (fields.has('54') && !/^\d{1,10}\.\d{2}$/.test(fields.get('54') || '')) return 'O valor do PIX está mal formatado.'
    const additional = fields.get('62'), additionalFields = additional ? parseTlv(additional) : null
    if (!additionalFields || additionalFields.get('05') !== '***') return 'O txid do PIX está inválido.'
    return ''
  } catch (error) { return error instanceof Error ? error.message : 'Payload PIX inválido.' }
}

export function pixPayload(company: PixCompany, total: number) {
  const key = company.chave_pix.trim(), keyError = validatePixKey(key)
  if (keyError) throw new Error(keyError)
  if (!Number.isFinite(total) || total <= 0 || total > 9999999999.99) throw new Error('O valor do PIX é inválido.')
  const merchantAccount = pixField('00', 'br.gov.bcb.pix') + pixField('01', key)
  const base = pixField('00', '01') + pixField('26', merchantAccount) + pixField('52', '0000')
    + pixField('53', '986') + pixField('54', total.toFixed(2)) + pixField('58', 'BR')
    + pixField('59', merchantText(company.nome_fantasia || company.razao_social, 'RECEBEDOR', 25))
    + pixField('60', merchantText(company.cidade, 'BRASILIA', 15)) + pixField('62', pixField('05', '***')) + '6304'
  const payload = base + pixCrc16(base), validationError = validatePixPayload(payload)
  if (validationError) throw new Error(validationError)
  return payload
}
