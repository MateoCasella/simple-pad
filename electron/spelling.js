const previousConfig = new WeakMap();

function configureSpelling(session, config) {
  if (!config || !['off', 'suggest', 'correct'].includes(config.mode) || !Array.isArray(config.words)) return;
  const language = config.language === 'en' ? 'en-US' : 'es';
  const prior = previousConfig.get(session);
  const enabled = config.mode !== 'off' && config.underlines !== false;
  if (!prior || prior.enabled !== enabled) session.setSpellCheckerEnabled(enabled);
  if (enabled && process.platform !== 'darwin' && prior?.language !== language) {
    const available = session.availableSpellCheckerLanguages;
    const dictionary = available.includes(language) ? language : available.find(id => id.startsWith(language + '-'));
    if (dictionary) session.setSpellCheckerLanguages([dictionary]);
  }
  const words = new Set(config.words.filter(word => typeof word === 'string' && word.length <= 80 && /^\p{L}[\p{L}\p{M}'’-]*$/u.test(word)));
  for (const word of prior?.words || []) if (!words.has(word)) session.removeWordFromSpellCheckerDictionary(word);
  for (const word of words) if (!prior?.words.has(word)) session.addWordToSpellCheckerDictionary(word);
  previousConfig.set(session, { enabled, language: enabled ? language : null, words });
}

function spellingMenuItems(contents, params, context) {
  if (!context?.word) return [];
  const { word, suggestion, language } = context;
  const send = (action, replacement) => {
    if (!contents.isDestroyed()) contents.send('spelling:action', { action, word, replacement });
  };
  const suggestions = new Set(suggestion ? [suggestion] : []);
  if (params.misspelledWord?.toLowerCase() === word.toLowerCase()) {
    for (const text of params.dictionarySuggestions || []) suggestions.add(text);
  }
  return [
    ...[...suggestions].slice(0, 5).map(text => ({ label: text, click: () => send('replace', text) })),
    { label: language === 'en' ? 'Add to my dictionary' : 'Agregar a mi diccionario', click: () => send('add') },
    { label: language === 'en' ? 'Ignore in this note' : 'Ignorar en esta nota', click: () => send('ignore') },
    { type: 'separator' }
  ];
}

module.exports = { configureSpelling, spellingMenuItems };
