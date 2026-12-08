const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validarHorarios, validarAgendamento, validarAgendamentoPermitido, lojaAberta } = require('./horariosAppWeb');
const dias = ['segunda','terca','quarta','quinta','sexta','sabado','domingo'];
const horarios = dias.map(dia => ({ dia, aberto: dia === 'segunda', inicio: '08:00', fim: '17:00' }));

test('valida programação semanal e mantém ausência em clientes antigos', () => {
  assert.deepEqual(validarHorarios(horarios), horarios);
  assert.equal(validarHorarios(undefined), null);
  assert.throws(() => validarHorarios([...horarios.slice(0,6), horarios[0]]));
  assert.throws(() => validarHorarios(horarios.map(h => ({...h, inicio:'18:00'}))));
});

test('aceita pedidos somente durante o horário da loja em Fortaleza', () => {
  assert.equal(lojaAberta(horarios, new Date('2026-12-07T10:59:00Z')), false);
  assert.equal(lojaAberta(horarios, new Date('2026-12-07T11:00:00Z')), true);
  assert.equal(lojaAberta(horarios, new Date('2026-12-07T19:59:00Z')), true);
  assert.equal(lojaAberta(horarios, new Date('2026-12-07T20:00:00Z')), false);
  assert.equal(lojaAberta(horarios, new Date('2026-12-08T12:00:00Z')), false);
  assert.equal(lojaAberta([], new Date('2026-12-07T12:00:00Z')), false);
});

test('permite agendamento apenas em horário de funcionamento futuro', () => {
  const agora = new Date('2026-12-03T12:00:00Z');
  assert.equal(validarAgendamento('2026-12-07T08:00', horarios, agora), '2026-12-07T08:00');
  assert.throws(() => validarAgendamento('2026-12-07T17:00', horarios, agora));
  assert.throws(() => validarAgendamento('2026-12-08T09:00', horarios, agora));
  assert.throws(() => validarAgendamento('2026-12-01T09:00', horarios, agora));
  assert.throws(() => validarAgendamento('2026-02-30T09:00', horarios, agora));
});

test('aceita pedidos imediatos, mas exige a permissão da loja para agendar', () => {
  const agora = new Date('2026-12-03T12:00:00Z');
  assert.equal(validarAgendamentoPermitido(null, horarios, false, agora), null);
  assert.throws(() => validarAgendamentoPermitido('2026-12-07T08:00', horarios, false, agora), /não está aceitando/);
  assert.equal(validarAgendamentoPermitido('2026-12-07T08:00', horarios, true, agora), '2026-12-07T08:00');
});
