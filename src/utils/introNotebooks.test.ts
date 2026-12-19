import test from 'node:test';
import assert from 'node:assert/strict';
import { createIntroNotebooks, createSeedState } from './introNotebooks';
import { cleanBook } from './storage';

test('the starting content is a tour plus examples, and every item is valid', () => {
  const books = createIntroNotebooks('Ctrl', 'Ctrl+K', 1280);
  assert.equal(books[0].name, 'Start here: a tour');
  assert.ok(books.length >= 6, 'tour and several examples');
  assert.equal(books[0].pages.length, 6);
  for (const b of books) {
    const clean = cleanBook(JSON.parse(JSON.stringify(b)));
    assert.ok(clean, b.name);
    b.pages.forEach((p, i) => {
      assert.equal(clean!.pages[i].items.length, p.items.length, `${b.name} / ${p.name}: no item is dropped by validation`);
      assert.ok(p.items.length >= 3, `${b.name} / ${p.name} has content`);
    });
  }
});

test('text lines stay narrow enough to read on a phone', () => {
  for (const b of createIntroNotebooks('Ctrl', 'Ctrl+K', 1280))
    for (const p of b.pages)
      for (const it of p.items)
        if (it.t === 't') for (const line of it.s.split('\n')) assert.ok(line.length <= 64, `${b.name}: “${line}”`);
});

test('the first view of every page fits the screen it was made for', () => {
  for (const [w, h] of [[1400, 900], [1280, 720], [390, 844]]) {
    for (const b of createIntroNotebooks('Ctrl', 'Ctrl+K', w, h)) {
      for (const p of b.pages) {
        assert.ok(p.view.z >= 0.4 && p.view.z <= 1, `${b.name} z=${p.view.z}`);
        assert.ok(p.view.z < 0.7 || w >= 1000, 'phones zoom out to fit the width');
      }
    }
  }
  assert.ok(createIntroNotebooks('Ctrl', 'Ctrl+K', 390, 844)[0].pages[0].view.x < 20);
});

test('the seed state opens on the tour', () => {
  const s = createSeedState('Ctrl', 'Ctrl+K');
  assert.equal(s.cur, s.books[0].id);
});
