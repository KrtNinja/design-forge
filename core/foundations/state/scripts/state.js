import { fields } from '../../../scripts/fields.js';

export function stateTokens(data, rules) {
  const { state } = fields(data, rules);
  for (const [name, group] of Object.entries(state)) {
    state[name] = { $type: name === 'focus-indicator' ? 'dimension' : 'opacity', ...group };
  }
  return { state };
}
