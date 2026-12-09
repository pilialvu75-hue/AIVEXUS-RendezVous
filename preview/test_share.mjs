import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const source = readFileSync(new URL('./rv022.js', import.meta.url), 'utf8');
const noop = () => {};
const exportButtons = [];
const appointmentButtons = { '[data-mail-id]': { dataset: { mailId: 'appt-1' } }, '[data-share-id]': { dataset: { shareId: 'appt-1' } } };
const el = {
  querySelector(selector) {
    return selector === '.card' ? { append: button => exportButtons.push(button) } : null;
  },
  querySelectorAll: selector => [appointmentButtons[selector]],
  append: noop,
};
const changes = [], messages = [], questions = [];
const db = {
  exportEmail: '',
  types: [{ id: 'consultation', name: 'Consultation' }],
  appointments: [{ id: 'appt-1', client: 'demo', name: 'Personne test', type: 'consultation', date: '2027-01-03', start: 540, duration: 30, status: 'confirmed' }],
  docs: [{ appointment: 'appt-1', client: 'demo', id: 'doc-1', from: 'admin', date: '2027-01-01', name: 'fiche.txt', mime: 'text/plain', data: 'data:text/plain;base64,ZW1wdHk=' }],
};
const context = createContext({
  db,
  book: noop, agenda: noop, settings: noop, docs: noop, mine: noop, entry: () => '<div></div>',
  role: 'admin', date: '2027-01-03',
  Core: { hh: String }, E: String,
  document: { getElementById: () => el, createElement: () => ({}), head: { append: noop } },
  confirm: question => { questions.push(question); return true; },
  toast: message => messages.push(message),
  render: noop,
  window: { RVExport: {
    shareExcelMode: (payload, to, mode) => changes.push({ format: 'excel', payload: JSON.parse(payload), to, mode }),
    shareAppointmentBundle: (payload, to, summary, id, mode) => changes.push({ format: 'zip', payload: JSON.parse(payload), to, id, mode }),
  } },
});
runInContext(source, context);
context.agenda();
const [excelEmail, excelShare] = exportButtons;
const zipEmail = appointmentButtons['[data-mail-id]'];
const zipShare = appointmentButtons['[data-share-id]'];
excelShare.onclick();
zipShare.onclick();
assert.deepEqual(changes.map(({ format, to, mode }) => [format, to, mode]), [['excel', '', 'share'], ['zip', '', 'share']]);
assert.equal(changes[0].payload.length, 2);
assert.equal(changes[1].id, 'appt-1');
assert.deepEqual(changes[1].payload.map(item => item.id), ['doc-1']);
assert.equal(messages.length, 0);
excelEmail.onclick();
zipEmail.onclick();
assert.equal(changes.length, 2, 'Without a configured address, e-mail must not open');
assert.equal(messages.length, 2);
db.exportEmail = 'admin@example.test';
excelEmail.onclick();
zipEmail.onclick();
excelShare.onclick();
zipShare.onclick();
assert.deepEqual(changes.slice(2).map(({ format, to, mode }) => [format, to, mode]), [
  ['excel', 'admin@example.test', 'email'], ['zip', 'admin@example.test', 'email'],
  ['excel', '', 'share'], ['zip', '', 'share'],
]);
assert.ok(questions.some(question => question.includes('admin@example.test')));
assert.ok(!questions.slice(-2).some(question => question.includes('admin@example.test')));
console.log('PASS: generic sharing with and without a configured e-mail; e-mail validation and attachments preserved.');
