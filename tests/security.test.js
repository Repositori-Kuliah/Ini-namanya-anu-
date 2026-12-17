import test from 'node:test';
import assert from 'node:assert/strict';
import { safeErrorMessage } from '../src/lib/domain.ts';

test('safeErrorMessage preserves clean Indonesian business messages', () => {
  assert.equal(
    safeErrorMessage('Menu "Rawon Lidah" sedang habis'),
    'Menu "Rawon Lidah" sedang habis',
  );
  assert.equal(
    safeErrorMessage({ message: 'Sesi ini sudah ditutup dan lunas' }),
    'Sesi ini sudah ditutup dan lunas',
  );
});

test('safeErrorMessage redacts raw SQL, PostgREST, JWT, and overly long errors', () => {
  const fallback = 'Terjadi kendala. Coba lagi beberapa saat.';
  assert.equal(safeErrorMessage('relation "public.orders" does not exist'), fallback);
  assert.equal(safeErrorMessage('column "secret_col" of relation "profiles" does not exist'), fallback);
  assert.equal(safeErrorMessage('new row violates row-level security policy'), fallback);
  assert.equal(safeErrorMessage('PGRST116: JSON object requested, multiple rows returned'), fallback);
  assert.equal(safeErrorMessage('JWT expired'), fallback);
  assert.equal(safeErrorMessage('x'.repeat(200)), fallback);
  assert.equal(safeErrorMessage(null, 'Custom fallback'), 'Custom fallback');
});
