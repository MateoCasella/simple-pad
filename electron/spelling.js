const MAX_SPELL_WORDS = 1000;
const previousConfig = new WeakMap();

function configureSpelling(session, config) {
  if (!session || !config || !['off', 'suggest', 'correct'].includes(config.mode) || !Array.isArray(config.words)) return;
  const language = config.language === 'en' ? 'en-US' : 'es';
  const prior = previousConfig.get(session);
  const state = prior || { enabled: null, language: null, words: new Set(), cleanedInitial: false };
  previousConfig.set(session, state);

  const enabled = config.mode !== 'off' && config.underlines !== false;
  if (state.enabled !== enabled) {
    try {
      if (typeof session.setSpellCheckerEnabled === 'function') session.setSpellCheckerEnabled(enabled);
      state.enabled = enabled;
    } catch { /* retry on next configure */ }
  }
  if (enabled && process.platform !== 'darwin' && state.language !== language) {
    const available = Array.isArray(session.availableSpellCheckerLanguages) ? session.availableSpellCheckerLanguages : [];
    const dictionary = available.includes(language) ? language : available.find(id => typeof id === 'string' && id.startsWith(language + '-'));
    if (dictionary && typeof session.setSpellCheckerLanguages === 'function') {
      try {
        const existing = typeof session.getSpellCheckerLanguages === 'function'
          ? session.getSpellCheckerLanguages()
          : (Array.isArray(session.spellCheckerLanguages) ? session.spellCheckerLanguages : []);
        const nextLangs = [dictionary, ...(Array.isArray(existing) ? existing.filter(id => id && id !== dictionary) : [])];
        session.setSpellCheckerLanguages(nextLangs);
        state.language = language;
      } catch { /* keep prior language state */ }
    }
  } else if (!enabled) {
    state.language = null;
  }

  const sanitized = new Set();
  for (const word of config.words) {
    if (sanitized.size >= MAX_SPELL_WORDS) break;
    if (typeof word === 'string' && word.length <= 80 && /^\p{L}[\p{L}\p{M}'’-]*$/u.test(word)) {
      sanitized.add(word);
    }
  }

  for (const word of [...state.words]) {
    if (!sanitized.has(word)) {
      try {
        if (typeof session.removeWordFromSpellCheckerDictionary === 'function') {
          session.removeWordFromSpellCheckerDictionary(word);
        }
        state.words.delete(word);
      } catch { /* retry removal next time */ }
    }
  }

  if (enabled) {
    for (const word of sanitized) {
      if (!state.words.has(word)) {
        try {
          if (typeof session.addWordToSpellCheckerDictionary === 'function') {
            session.addWordToSpellCheckerDictionary(word);
          }
          state.words.add(word);
        } catch { /* do not record failed word in state */ }
      }
    }
    if (!state.cleanedInitial && typeof session.listWordsInSpellCheckerDictionary === 'function' && typeof session.removeWordFromSpellCheckerDictionary === 'function') {
      state.cleanedInitial = true;
      Promise.resolve(session.listWordsInSpellCheckerDictionary()).then(persisted => {
        if (!Array.isArray(persisted)) return;
        for (const word of persisted) {
          if (typeof word === 'string' && !sanitized.has(word) && !state.words.has(word)) {
            try { session.removeWordFromSpellCheckerDictionary(word); } catch {}
          }
        }
      }).catch(() => {});
    }
  }
}

function spellingMenuItems(contents, params, context) {
  if (!contents || typeof contents.isDestroyed !== 'function') return [];
  const safeParams = (params && typeof params === 'object') ? params : {};
  const ctxWord = typeof context?.word === 'string' ? context.word.trim() : '';
  const nativeMisspelled = typeof safeParams.misspelledWord === 'string' ? safeParams.misspelledWord.trim() : '';
  const nativeSuggestions = Array.isArray(safeParams.dictionarySuggestions)
    ? safeParams.dictionarySuggestions.filter(s => typeof s === 'string' && s.trim())
    : [];

  if (!ctxWord) {
    if (!nativeMisspelled || !nativeSuggestions.length) return [];
    const items = nativeSuggestions.slice(0, 5).map(text => ({
      label: text,
      click: () => {
        if (!contents.isDestroyed() && typeof contents.replaceMisspelling === 'function') {
          contents.replaceMisspelling(text);
        }
      }
    }));
    items.push({ type: 'separator' });
    return items;
  }

  const suggestion = typeof context?.suggestion === 'string' ? context.suggestion : '';
  const language = context?.language;
  const send = (action, replacement) => {
    if (!contents.isDestroyed()) contents.send('spelling:action', { action, word: ctxWord, replacement });
  };
  const suggestions = new Set(suggestion ? [suggestion] : []);
  if (nativeMisspelled && nativeMisspelled.toLowerCase() === ctxWord.toLowerCase()) {
    for (const text of nativeSuggestions) suggestions.add(text);
  }
  return [
    ...[...suggestions].slice(0, 5).map(text => ({ label: text, click: () => send('replace', text) })),
    { label: language === 'en' ? 'Add to my dictionary' : 'Agregar a mi diccionario', click: () => send('add') },
    { label: language === 'en' ? 'Ignore in this note' : 'Ignorar en esta nota', click: () => send('ignore') },
    { type: 'separator' }
  ];
}

module.exports = { configureSpelling, spellingMenuItems };
