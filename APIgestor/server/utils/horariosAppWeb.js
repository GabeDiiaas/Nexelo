const dias = ['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo'];
const horaValida = valor => typeof valor === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(valor);
const fusoLoja = 'America/Fortaleza';

function lojaAberta(horarios, agora = new Date()) {
  if (!Array.isArray(horarios) || horarios.length !== 7) return false;
  const partes = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: fusoLoja, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(agora).map(parte => [parte.type, parte.value]));
  const dia = {Mon:'segunda',Tue:'terca',Wed:'quarta',Thu:'quinta',Fri:'sexta',Sat:'sabado',Sun:'domingo'}[partes.weekday];
  const horario = horarios.find(item => item?.dia === dia);
  const hora = `${partes.hour}:${partes.minute}`;
  return Boolean(horario?.aberto && horaValida(horario.inicio) && horaValida(horario.fim) && hora >= horario.inicio && hora < horario.fim);
}

function validarHorarios(horarios) {
  if (horarios === undefined) return null;
  if (!Array.isArray(horarios) || (horarios.length !== 0 && horarios.length !== 7)) throw new Error('Informe os horários dos sete dias da semana.');
  if (!horarios.length) return [];
  return dias.map(dia => {
    const encontrados = horarios.filter(item => item && item.dia === dia);
    if (encontrados.length !== 1) throw new Error('Informe cada dia da semana uma única vez.');
    const { aberto, inicio, fim } = encontrados[0];
    if (typeof aberto !== 'boolean' || !horaValida(inicio) || !horaValida(fim)) throw new Error('Informe horários válidos para cada dia.');
    if (aberto && inicio >= fim) throw new Error('O horário de fechamento deve ser posterior ao de abertura.');
    return { dia, aberto, inicio, fim };
  });
}
function validarAgendamento(valor, horarios, agora = new Date()) {
  if (valor == null || valor === '') return null;
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) throw new Error('Informe uma data e horário válidos.');
  const data = new Date(valor + ':00-03:00');
  const dataCalendario = new Date(valor.slice(0,10)+'T00:00:00Z');
  if (!Number.isFinite(data.getTime()) || !Number.isFinite(dataCalendario.getTime()) || dataCalendario.toISOString().slice(0,10) !== valor.slice(0,10) || data <= agora) throw new Error('Escolha uma data e horário futuros válidos.');
  if (!Array.isArray(horarios) || horarios.length !== 7) throw new Error('A loja ainda não configurou os horários para agendamento.');
  const dia = new Date(valor.slice(0,10)+'T12:00:00Z').getUTCDay();
  const horario = horarios.find(item => item.dia === ['domingo',...dias.slice(0,6)][dia]);
  const hora = valor.slice(11,16);
  if (!horario?.aberto || hora < horario.inicio || hora >= horario.fim) throw new Error('Escolha um horário dentro do funcionamento da loja.');
  return valor;
}
function validarAgendamentoPermitido(valor, horarios, permitido, agora = new Date()) {
  if (valor != null && valor !== '' && permitido !== true) throw new Error('Esta loja não está aceitando pedidos agendados.');
  return validarAgendamento(valor, horarios, agora);
}
module.exports = { validarHorarios, validarAgendamento, validarAgendamentoPermitido, lojaAberta };
