/** The career shelf without a browser. Set `broken` to a method name to make it fail. */
function memoryShelf() {
  const cards = new Map(), saves = new Map(), copy = value => JSON.parse(JSON.stringify(value));
  const shelf = { broken: '' }, add = (name, work) => { shelf[name] = async (...args) => { if (shelf.broken === name || shelf.broken === 'all') throw new Error('blocked'); return work(...args); }; };
  add('list', () => [...cards.values()].map(copy));
  add('read', id => saves.get(id) ?? null);
  add('put', (info, save) => { cards.set(info.id, copy(info)); saves.set(info.id, save); });
  add('note', (id, changes) => { if (cards.has(id)) cards.set(id, copy({ ...cards.get(id), ...changes })); });
  add('remove', id => { cards.delete(id); saves.delete(id); });
  return shelf;
}
module.exports = { memoryShelf };
