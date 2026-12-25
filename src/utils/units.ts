import type { UnitOfMeasure } from '../types';

export function buildUnitStepMap(units: UnitOfMeasure[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const unit of units) {
    map.set(unit.abbr.toLowerCase(), unit.mode.startsWith('Fracionada') ? 0.5 : 1);
  }
  return map;
}

export function getUnitStep(unitAbbr: string, stepMap: Map<string, number>): number {
  const normalized = unitAbbr.toLowerCase();
  return stepMap.get(normalized) ?? (normalized === 'kg' ? 0.5 : 1);
}
