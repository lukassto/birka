import type { Option, Tag } from '../core/types';
import { getInputProps } from './getInputProps';
import type { GetterContext } from './getters-context';
import {
  getErrorProps,
  getLabelProps,
  getLimitProps,
  getListboxProps,
  getOptionProps,
  getPopupProps,
  getPopupStatusProps,
  getRootProps,
  getStatusProps,
  getTagListProps,
} from './getListProps';
import type { OptionParts } from './getListProps';
import { partProps } from './feature';
import { getEditInputProps, getRemoveProps, getTagProps } from './getTagProps';

/** Binds every prop getter to the per-render context. */
export function createGetters(ctx: GetterContext) {
  return {
    getRootProps: () => getRootProps(ctx),
    getLabelProps: () => getLabelProps(ctx),
    getInputProps: () => getInputProps(ctx),
    getTagListProps: () => getTagListProps(ctx),
    getTagProps: (tag: Tag) => getTagProps(ctx, tag),
    getRemoveProps: (tag: Tag) => getRemoveProps(ctx, tag),
    getEditInputProps: (tag: Tag) => getEditInputProps(ctx, tag),
    getListboxProps: () => getListboxProps(ctx),
    getOptionProps: (option: Option, index: number, parts?: OptionParts) =>
      getOptionProps(ctx, option, index, parts),
    getErrorProps: () => getErrorProps(ctx),
    getPopupProps: () => getPopupProps(ctx),
    getPopupStatusProps: () => getPopupStatusProps(ctx),
    getLimitProps: () => getLimitProps(ctx),
    getStatusProps: () => getStatusProps(ctx),
    getPendingProps: (tag: Tag) => partProps(ctx, 'pending', tag),
    getCancelPendingProps: (tag: Tag) => partProps(ctx, 'cancelPending', tag),
    getMoveProps: (tag: Tag, direction: 'earlier' | 'later') =>
      partProps(ctx, 'move', tag, direction),
    getReorderHintProps: () => partProps(ctx, 'hint'),
  };
}
