import type { Feature } from './react/feature';
import { reorder as reorderBase } from './react/features/reorder';
import { MoveButton } from './ui/MoveButton';

/** Moving tags by pointer drag, by Alt+Arrow and with the buttons of `moveButtons`. */
export const reorder: Feature = { ...reorderBase, ui: { move: MoveButton } };

export { moveTag, nearestIndex, resolveTarget, withReorder } from './core/reorder';
export type { Move, Rect } from './core/reorder';
export type { ReorderInfo } from './react/types';
