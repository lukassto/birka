export type PopupStatus = 'loading' | 'error' | 'empty' | null;

/** What the popup shows instead of options: the error, the loading row, or "no suggestions". */
export function derivePopupStatus(
  wantsPopup: boolean,
  suggestions: { hasError: boolean; isLoading: boolean },
  optionCount: number,
): PopupStatus {
  if (!wantsPopup) return null;
  if (suggestions.hasError) return 'error';
  if (suggestions.isLoading) return 'loading';
  return optionCount === 0 ? 'empty' : null;
}
