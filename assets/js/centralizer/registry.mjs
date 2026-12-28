/**
 * CENTRALIZER REGISTRY
 * Stores only explicitly registered A-Z groups and their extensions.
 */
import { normaliseExtensionDefinition, normaliseGroupDefinition } from "./rules.mjs";

export function createRegistry() {
  const groups = new Map();
  const extensions = new Map();

  function registerGroup(id, options = {}) {
    if (groups.has(id)) throw new Error("Duplicate group identifier: " + id);
    groups.set(id, normaliseGroupDefinition(id, options));
    return api;
  }

  function registerExtension(definition) {
    const id = definition?.id;
    if (extensions.has(id)) throw new Error("Duplicate extension identifier: " + id);
    const normalised = normaliseExtensionDefinition(definition, new Set(groups.keys()));
    extensions.set(normalised.id, normalised);
    return api;
  }

  function describeGroup(group) {
    return {
      ...group,
      extensionCount: [...extensions.values()].filter(item => item.group === group.id).length
    };
  }

  const api = {
    registerGroup,
    registerExtension,
    getGroups: () => [...groups.values()].map(describeGroup),
    getExtensions: () => [...extensions.values()],
    getGroup: id => {
      const group = groups.get(id);
      return group ? describeGroup(group) : null;
    },
    getExtensionCount: id => groups.has(id)
      ? [...extensions.values()].filter(item => item.group === id).length
      : null,
    getExtension: id => extensions.get(id) || null,
    hasGroup: id => groups.has(id),
    hasExtension: id => extensions.has(id)
  };
  return api;
}
