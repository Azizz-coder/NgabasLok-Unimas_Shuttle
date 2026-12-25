import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_IDS,
  THEME_NAME_KEYS,
  THEME_SWATCH,
  THEME_STORAGE_KEY,
  applyTheme,
  getInitialTheme,
  isThemeId,
} from './themeStore';

test('isThemeId accepts exactly the five supported themes', () => {
  for (const id of ['light', 'dark', 'spacy', 'cyberpunk', 'botanical']) {
    assert.equal(isThemeId(id), true);
  }
  assert.equal(isThemeId('solarized'), false);
  assert.equal(isThemeId(''), false);
  assert.equal(isThemeId(null), false);
  assert.equal(isThemeId(undefined), false);
  assert.equal(isThemeId(42), false);
});

test('every theme has a name key and swatch pair', () => {
  for (const id of THEME_IDS) {
    assert.ok(THEME_NAME_KEYS[id], `missing name key for ${id}`);
    assert.ok(THEME_SWATCH[id].surface.startsWith('#'), `missing surface swatch for ${id}`);
    assert.ok(THEME_SWATCH[id].accent.startsWith('#'), `missing accent swatch for ${id}`);
  }
  assert.equal(Object.keys(THEME_NAME_KEYS).length, THEME_IDS.length);
  assert.equal(Object.keys(THEME_SWATCH).length, THEME_IDS.length);
  assert.equal(THEME_STORAGE_KEY, 'ngabas_theme');
});

/**
 * The store reads `window.localStorage` at call time (per-call seam), so a
 * plain mutable holder is enough to drive every storage path — no module
 * re-import tricks needed.
 */
function withWindow(windowMock: unknown, fn: () => void): void {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { window?: unknown }).window = windowMock;
  try {
    fn();
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
    (globalThis as { document?: unknown }).document = prevDoc;
  }
}

function withDocument(documentMock: unknown, fn: () => void): void {
  const prevDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = documentMock;
  try {
    fn();
  } finally {
    (globalThis as { document?: unknown }).document = prevDoc;
  }
}

test('getInitialTheme falls back to light for missing, unknown, or throwing storage', () => {
  // No window at all (SSR / non-browser).
  withWindow(undefined, () => {
    assert.equal(getInitialTheme(), 'light');
  });

  withWindow({ localStorage: { getItem: () => 'cyberpunk' } }, () => {
    assert.equal(getInitialTheme(), 'cyberpunk');
  });

  withWindow({ localStorage: { getItem: () => 'not-a-theme' } }, () => {
    assert.equal(getInitialTheme(), 'light');
  });

  withWindow({ localStorage: { getItem: () => null } }, () => {
    assert.equal(getInitialTheme(), 'light');
  });

  // Storage that throws (restricted iframe) must not break startup.
  withWindow(
    {
      localStorage: {
        getItem: () => {
          throw new Error('quota');
        },
      },
    },
    () => {
      assert.equal(getInitialTheme(), 'light');
    },
  );
});

test('applyTheme sets data-theme on <html> and persists to ngabas_theme', () => {
  const setAttrs: Record<string, string> = {};
  const written: [string, string][] = [];
  withWindow(
    {
      localStorage: {
        getItem: () => null,
        setItem: (k: string, v: string) => {
          written.push([k, v]);
        },
      },
    },
    () => {
      withDocument(
        {
          documentElement: {
            setAttribute: (key: string, value: string) => {
              setAttrs[key] = value;
            },
          },
        },
        () => {
          applyTheme('botanical');
        },
      );
    },
  );
  assert.equal(setAttrs['data-theme'], 'botanical');
  assert.deepEqual(written, [[THEME_STORAGE_KEY, 'botanical']]);
});

test('applyTheme survives a throwing localStorage and missing document', () => {
  withWindow(
    {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error('restricted');
        },
      },
    },
    () => {
      // No document: only the persistence path runs, and it must not throw.
      withDocument(undefined, () => {
        applyTheme('spacy');
      });
    },
  );
  assert.ok(true);
});
