import type { ReactNode } from 'react';
import type { Tag } from '../core/types';
import type { UseTagsInputReturn } from '../react/useTagsInput';
import { EarlierIcon, LaterIcon } from './icons';

export interface MoveButtonProps {
  api: UseTagsInputReturn;
  tag: Tag;
  direction: 'earlier' | 'later';
}

/** A button on a tag that moves it one place. Part of `birka/reorder`, drawn with `moveButtons`. */
export function MoveButton({ api, tag, direction }: MoveButtonProps): ReactNode {
  return (
    <button type="button" data-ti-move={direction} {...api.getMoveProps(tag, direction)}>
      {direction === 'earlier' ? <EarlierIcon /> : <LaterIcon />}
    </button>
  );
}
