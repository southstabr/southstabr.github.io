/**
 * CENTRALIZER EVALUATOR
 * Pure global-composition search. Every group may choose one option or none.
 */
import { finite, explainExtension, toList } from "./rules.mjs";

const MAX_COMBINATIONS = 8192;

function dependenciesSatisfied(extension, selected) {
  const required = toList(extension.requires);
  const requiredAny = toList(extension.requiresAny);
  return required.every(id => selected.has(id)) &&
    (requiredAny.length === 0 || requiredAny.some(id => selected.has(id)));
}

function compatiblePair(left, right) {
  if (toList(left.conflictsWith).includes(right.id)) return false;
  if (toList(right.conflictsWith).includes(left.id)) return false;
  if (toList(left.replaces).includes(right.id)) return false;
  if (toList(right.replaces).includes(left.id)) return false;
  if (Array.isArray(left.compatibleWith) && !left.compatibleWith.includes(right.id)) return false;
  if (Array.isArray(right.compatibleWith) && !right.compatibleWith.includes(left.id)) return false;
  return true;
}

function combinationsForGroup(group, candidates) {
  const options = [[]];
  const limit = group.exclusive !== false
    ? 1
    : Math.max(1, Math.floor(finite(group.maxActive, candidates.length || 1)));

  function visit(start, chosen) {
    if (chosen.length) options.push([...chosen]);
    if (chosen.length >= limit) return;
    for (let index = start; index < candidates.length; index++) {
      const candidate = candidates[index];
      if (chosen.every(other => compatiblePair(candidate.extension, other.extension))) {
        chosen.push(candidate);
        visit(index + 1, chosen);
        chosen.pop();
      }
    }
  }
  visit(0, []);
  return options;
}

function compositionCost(selected, definitions, context) {
  const selectedIds = new Set(selected.map(item => item.extension.id));
  const regions = new Map();
  let totalArea = 0;
  let totalLegibility = 0;
  let legibilityCount = 0;
  let enhancementCount = 0;

  for (const item of selected) {
    const extension = item.extension;
    const parent = extension.cost?.parent;
    const contributionWeight = Math.max(0, Math.min(1, finite(extension.cost?.scoreWeight, parent ? 0 : 1)));
    if (parent && selectedIds.has(parent)) {
      if (contributionWeight === 0) enhancementCount++;
      continue;
    }
    const cost = item.explanation.cost;
    const current = regions.get(cost.region) || { area: 0, availableArea: cost.availableArea };
    current.area += cost.area;
    current.availableArea = Math.max(current.availableArea, cost.availableArea);
    regions.set(cost.region, current);
    totalArea += cost.area;
    if (contributionWeight > 0) {
      totalLegibility += item.explanation.metrics.legibility;
      legibilityCount++;
    } else {
      enhancementCount++;
    }
  }

  let penalty = 0;
  const regionDiagnostics = {};
  for (const [name, region] of regions) {
    const ratio = region.area / Math.max(1, region.availableArea);
    const excess = Math.max(0, ratio - 1);
    const regionPenalty = Math.min(24, excess * 12);
    penalty += regionPenalty;
    regionDiagnostics[name] = {
      estimatedArea: Math.round(region.area),
      availableArea: Math.round(region.availableArea),
      loadRatio: Number(ratio.toFixed(3)),
      penalty: Number(regionPenalty.toFixed(2))
    };
  }

  return {
    penalty,
    totalArea,
    averageLegibility: legibilityCount ? totalLegibility / legibilityCount : 100,
    enhancementCount,
    regions: regionDiagnostics
  };
}

function canonicalIds(selected) {
  return selected.map(item => item.extension.id).sort();
}

function sameIds(left, right) {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

/**
 * Enumerates complete cross-group combinations. A group can intentionally be
 * empty; dependencies, conflicts, regional load and exclusivity are checked
 * against the whole proposed composition before it can win.
 */
export function selectExtensions(groups, extensions, context = {}, previousSelections = {}, disabled = new Set()) {
  const definitions = new Map(extensions.map(extension => [extension.id, extension]));
  const groupList = [...groups].sort((a, b) =>
    finite(b.priority) - finite(a.priority) || String(a.id).localeCompare(String(b.id))
  );
  const candidateRecords = new Map();
  const optionsByGroup = new Map();
  const compositionRejected = new Set();
  const contractRejected = new Map();

  for (const group of groupList) {
    const records = extensions
      .filter(extension => extension.group === group.id)
      .map(extension => {
        let explanation;
        if (extension.enabled === false || disabled.has(extension.id)) {
          explanation = {
            id: extension.id, feasible: false, score: Number.NEGATIVE_INFINITY,
            reasons: [disabled.has(extension.id) ? "disabled-by-runtime" : "disabled-by-catalogue"],
            metrics: {}, cost: {}
          };
        } else {
          explanation = explainExtension(extension, context, group.weights);
        }
        const belowThreshold = explanation.feasible && explanation.score < finite(group.minScore, 42);
        return {
          extension,
          explanation,
          score: explanation.score,
          eligible: explanation.feasible && !belowThreshold,
          reason: !explanation.feasible
            ? explanation.reasons.join(", ")
            : belowThreshold
              ? "below-group-quality-threshold"
              : compositionRejected.has(extension.id)
              ? "rejected-by-combined-region-cost"
              : "eligible"
        };
      });
    candidateRecords.set(group.id, records);
    optionsByGroup.set(group.id, combinationsForGroup(
      group,
      records.filter(record => record.eligible)
    ));
  }

  const validCombinations = [];
  let combinationsEvaluated = 0;
  const chosenByGroup = new Map();

  function inspectCombination() {
    combinationsEvaluated++;
    const selected = [...chosenByGroup.values()].flat();
    const selectedIds = new Set(selected.map(item => item.extension.id));

    for (const item of selected) {
      if (!dependenciesSatisfied(item.extension, selectedIds)) {
        const missing = [...toList(item.extension.requires).filter(id => !selectedIds.has(id))];
        const anyMissing = toList(item.extension.requiresAny).length && !toList(item.extension.requiresAny).some(id => selectedIds.has(id));
        contractRejected.set(item.extension.id, missing.length ? "missing-dependency:" + missing.join(",") : anyMissing ? "no-requiresAny-match" : "dependency-contract-not-met");
        return;
      }
    }
    for (let index = 0; index < selected.length; index++) {
      for (let other = index + 1; other < selected.length; other++) {
        if (!compatiblePair(selected[index].extension, selected[other].extension)) {
          contractRejected.set(selected[index].extension.id, "incompatible-with:" + selected[other].extension.id);
          contractRejected.set(selected[other].extension.id, "incompatible-with:" + selected[index].extension.id);
          return;
        }
      }
    }

    const cost = compositionCost(selected, definitions, context);
    let rawScore = 0;
    for (const item of selected) {
      const group = groupList.find(entry => entry.id === item.extension.group);
      const groupFactor = 0.85 + Math.min(100, Math.max(0, finite(group?.priority))) / 100 * 0.15;
      const contribution = Math.max(0, Math.min(1, finite(item.extension.cost?.scoreWeight, item.extension.cost?.parent ? 0 : 1)));
      rawScore += item.score * groupFactor * contribution;
      const parentSelected = item.extension.cost?.parent && selectedIds.has(item.extension.cost.parent);
      const regionLoad = cost.regions[item.explanation.cost.region];
      const penaltyShare = parentSelected || !regionLoad
        ? 0
        : regionLoad.penalty * item.explanation.cost.area / Math.max(1, regionLoad.estimatedArea);
      if (item.score * groupFactor - penaltyShare < finite(group?.minScore, 42)) {
        compositionRejected.add(item.extension.id);
        return;
      }
    }
    const score = rawScore - cost.penalty;
    validCombinations.push({
      selected,
      ids: canonicalIds(selected),
      score,
      rawScore,
      cost
    });
  }

  function walk(index) {
    if (combinationsEvaluated >= MAX_COMBINATIONS) return;
    if (index >= groupList.length) {
      inspectCombination();
      return;
    }
    const group = groupList[index];
    const options = optionsByGroup.get(group.id) || [[]];
    for (const option of options) {
      chosenByGroup.set(group.id, option);
      walk(index + 1);
      if (combinationsEvaluated >= MAX_COMBINATIONS) break;
    }
    chosenByGroup.delete(group.id);
  }
  walk(0);

  validCombinations.sort((left, right) => {
    const delta = right.score - left.score;
    if (Math.abs(delta) > 0.25) return delta;
    if (Math.abs(left.cost.totalArea - right.cost.totalArea) > 1) {
      return left.cost.totalArea - right.cost.totalArea;
    }
    if (Math.abs(left.cost.averageLegibility - right.cost.averageLegibility) > 0.01) {
      return right.cost.averageLegibility - left.cost.averageLegibility;
    }
    if (left.cost.enhancementCount !== right.cost.enhancementCount) {
      return right.cost.enhancementCount - left.cost.enhancementCount;
    }
    return right.ids.join("|").localeCompare(left.ids.join("|"));
  });

  let winner = validCombinations[0] || {
    selected: [], ids: [], score: 0, rawScore: 0,
    cost: { penalty: 0, totalArea: 0, averageLegibility: 100, enhancementCount: 0, regions: {} }
  };

  const previousIds = [];
  for (const value of Object.values(previousSelections || {})) {
    previousIds.push(...(Array.isArray(value) ? value : value ? [value] : []));
  }
  previousIds.sort();
  const previousCombination = validCombinations.find(item => sameIds(item.ids, previousIds));
  if (previousCombination && previousCombination !== winner) {
    const changedGroups = groupList.filter(group => {
      const previousValue = previousSelections?.[group.id];
      const previousGroupIds = (Array.isArray(previousValue) ? previousValue : previousValue ? [previousValue] : []).slice().sort();
      const nextGroupIds = previousCombination.selected.filter(item => item.extension.group === group.id).map(item => item.extension.id).sort();
      return !sameIds(previousGroupIds, nextGroupIds);
    });
    const margin = changedGroups.length
      ? Math.min(...changedGroups.map(group => Math.max(0, finite(group.switchMargin, 5))))
      : 0;
    if (previousCombination.score >= winner.score - margin) winner = previousCombination;
  }

  const activeIds = winner.ids;
  const activeSet = new Set(activeIds);
  const groupSelections = {};
  const diagnostics = {};

  for (const group of groupList) {
    const records = candidateRecords.get(group.id) || [];
    const chosen = records.filter(record => activeSet.has(record.extension.id));
    groupSelections[group.id] = chosen.map(record => record.extension.id);
    diagnostics[group.id] = {
      selected: groupSelections[group.id],
      reason: chosen.length
        ? "selected-in-highest-scoring-compatible-composition"
        : records.length && records.every(record => !record.eligible)
          ? "all-candidates-ineligible"
          : records.length
            ? "no-candidate-selected-in-winning-global-composition"
            : "group-has-no-registered-extensions",
      candidates: records.map(record => ({
        id: record.extension.id,
        eligible: record.eligible,
        selected: activeSet.has(record.extension.id),
        reason: activeSet.has(record.extension.id)
          ? "selected-in-winning-composition"
          : contractRejected.get(record.extension.id) || (compositionRejected.has(record.extension.id)
            ? "rejected-by-combined-region-cost"
            : record.eligible ? "eligible-but-not-selected-by-global-score" : record.reason),
        score: Number.isFinite(record.score) ? Number(record.score.toFixed(2)) : null,
        scoreContributionWeight: Math.max(0, Math.min(1, finite(record.extension.cost?.scoreWeight, record.extension.cost?.parent ? 0 : 1))),
        metrics: record.explanation.metrics,
        cost: record.explanation.cost
      }))
    };
  }

  diagnostics.environment = {
    width: finite(context.width), height: finite(context.height),
    footerWidth: finite(context.footerWidth), footerHeight: finite(context.footerHeight),
    deviceClass: context.deviceClass || "unknown",
    viewportProfile: context.viewportProfile || "unknown",
    layoutFlow: context.layoutFlow || "unknown",
    theme: context.theme || "unknown", language: context.language || "unknown",
    geometryKey: context.geometryKey || "unknown",
    measurements: context.measurements || {}
  };
  diagnostics.composition = {
    selectedCombination: activeIds,
    score: Number(winner.score.toFixed(2)),
    rawScore: Number(winner.rawScore.toFixed(2)),
    costPenalty: Number(winner.cost.penalty.toFixed(2)),
    enhancementCount: winner.cost.enhancementCount,
    regions: winner.cost.regions,
    combinationsEvaluated,
    searchLimitReached: combinationsEvaluated >= MAX_COMBINATIONS,
    alternatives: validCombinations.slice(0, 6).map(item => ({
      extensions: item.ids,
      score: Number(item.score.toFixed(2)),
      rawScore: Number(item.rawScore.toFixed(2)),
      costPenalty: Number(item.cost.penalty.toFixed(2)),
      enhancementCount: item.cost.enhancementCount,
      regions: item.cost.regions
    }))
  };

  return { activeIds, groupSelections, diagnostics };
}
