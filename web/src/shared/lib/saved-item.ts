/** A conta or category the API just saved. `previousGroupId` is set on an edit. */
export type SavedItem = {
  name: string;
  groupId?: string | null;
  previousGroupId?: string | null;
  hasAmount: boolean;
};

type Listener = (item: SavedItem) => void;

let listener: Listener | undefined;

export const announceSaved = (item: SavedItem) => listener?.(item);

/** One listener at a time; returns its removal. */
export const onItemSaved = (next: Listener) => {
  listener = next;
  return () => {
    listener = undefined;
  };
};
