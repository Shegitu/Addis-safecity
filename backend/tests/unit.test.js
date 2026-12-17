// Pure-logic tests (no database needed): npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL ||= 'postgresql://u:p@localhost:5432/test';
process.env.JWT_SECRET ||= 'x'.repeat(48);

const { TRANSITIONS, canTransition } = await import('../src/services/incident.service.js');
const { haversineMeters, toCsv, roundCoord, referenceCode } = await import('../src/utils/helpers.js');
const { detectEmergency } = await import('../src/services/chatbot.service.js');

test('lifecycle: cancelled is terminal, resolved can only reopen', () => {
  assert.deepEqual(TRANSITIONS.CANCELLED, []);
  assert.deepEqual(TRANSITIONS.RESOLVED, ['REOPENED']);
  assert.equal(canTransition('SUBMITTED', 'RESOLVED'), false);
  assert.equal(canTransition('VERIFIED', 'ASSIGNED'), true);
});

test('every transition target is a known status', () => {
  const known = new Set(Object.keys(TRANSITIONS));
  for (const targets of Object.values(TRANSITIONS)) for (const t of targets) assert.ok(known.has(t), t);
});

test('haversine distance is sensible', () => {
  const d = haversineMeters(9.03, 38.74, 9.03, 38.741);
  assert.ok(d > 100 && d < 120, String(d));
});

test('public map coordinates are rounded', () => {
  assert.equal(roundCoord(9.012345), 9.012);
});

test('csv escapes quotes and blocks formula injection', () => {
  const csv = toCsv([{ a: '=SUM(A1)', b: 'say "hi", ok' }], [{ header: 'a', value: (r) => r.a }, { header: 'b', value: (r) => r.b }]);
  assert.ok(csv.includes("'=SUM(A1)"));
  assert.ok(csv.includes('"say ""hi"", ok"'));
});

test('reference codes look right', () => {
  assert.match(referenceCode(), /^ASC-\d{8}-[A-Z2-9]{5}$/);
});

test('emergency words are detected in several languages', () => {
  assert.ok(detectEmergency('There is a fire in my building'));
  assert.ok(detectEmergency('እሳት ተነስቷል'));
  assert.ok(!detectEmergency('How do I change my language?'));
});
