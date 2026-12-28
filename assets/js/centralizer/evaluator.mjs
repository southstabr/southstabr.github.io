/**
 * CENTRALIZER EVALUATOR
 * Pure selection logic. It has no DOM, browser or network dependencies.
 */
import { finite, scoreExtension, toList } from "./rules.mjs";

function dependenciesSatisfied(extension, selected) {
  const required = toList(extension.requires);
  const requiredAny = toList(extension.requiresAny);
  if (!required.every(id => selected.has(id))) return false;
  return requiredAny.length === 0 || requiredAny.some(id => selected.has(id));
}

function compatibleWithSelection(extension, selected, definitions) {
  const declared = Array.isArray(extension.compatibleWith)
    ? new Set(extension.compatibleWith)
    : null;

  for (const selectedId of selected) {
    const other = definitions.get(selectedId);
    if (!other) continue;
    if (toList(extension.conflictsWith).includes(selectedId)) return false;
    if (toList(other.conflictsWith).includes(extension.id)) return false;
    if (toList(extension.replaces).includes(selectedId)) return false;
    if (toList(other.replaces).includes(extension.id)) return false;
    if (declared && !declared.has(selectedId)) return false;
    if (Array.isArray(other.compatibleWith) && !other.compatibleWith.includes(extension.id)) return false;
  }
  return true;
}

/**
 * Dependencies should point to groups with equal or higher group priority.
 * A switch margin preserves a valid current choice near layout boundaries.
 */
export function selectExtensions(groups, extensions, context, previousSelections = {}, disabled = new Set()) {
  const definitions = new Map(extensions.map(extension => [extension.id, extension]));
  const selected = new Set();
  const groupSelections = {};
  const diagnostics = {};
  const groupList = [...groups].sort((a, b) => finite(b.priority) - finite(a.priority));

  for (const group of groupList) {
    const candidates = extensions
      .filter(extension =>
        extension.group === group.id &&
        extension.enabled !== false &&
        !disabled.has(extension.id)
      )
      .map(extension => ({ extension, score: scoreExtension(extension, context) }))
      .filter(item => Number.isFinite(item.score))
      .filter(item => dependenciesSatisfied(item.extension, selected))
      .filter(item => compatibleWithSelection(item.extension, selected, definitions))
      .sort((a, b) =>
        b.score - a.score ||
        finite(b.extension.priority) - finite(a.extension.priority)
      );

    diagnostics[group.id] = candidates.map(item => ({
      id: item.extension.id,
      score: item.score,
      informationValue: item.extension.informationValue,
      legibility: item.extension.legibility
    }));

    const chosen = [];
    const previousValue = previousSelections[group.id];
    const previousId = Array.isArray(previousValue) ? previousValue[0] : previousValue;
    const previousCandidate = candidates.find(item => item.extension.id === previousId);

    if (group.exclusive !== false) {
      let winner = candidates[0] || null;
      const margin = Math.max(0, finite(group.switchMargin, 4));
      if (
        previousCandidate &&
        winner &&
        winner.extension.id !== previousCandidate.extension.id &&
        previousCandidate.score >= winner.score - margin
      ) {
        winner = previousCandidate;
      }
      if (winner) chosen.push(winner.extension);
    } else {
      const maxActive = Math.max(1, Math.floor(finite(group.maxActive, candidates.length || 1)));
      for (const item of candidates) {
        if (chosen.length >= maxActive) break;
        const alreadySelected = new Set([
          ...selected,
          ...chosen.map(extension => extension.id)
        ]);
        if (compatibleWithSelection(item.extension, alreadySelected, definitions)) {
          chosen.push(item.extension);
        }
      }
    }

    if (!chosen.length && group.fallbackId) {
      const fallback = definitions.get(group.fallbackId);
      if (fallback?.essentialFallback === true) chosen.push(fallback);
    }

    groupSelections[group.id] = chosen.map(extension => extension.id);
    chosen.forEach(extension => selected.add(extension.id));
  }

  return {
    activeIds: [...selected],
    groupSelections,
    diagnostics
  };
}
