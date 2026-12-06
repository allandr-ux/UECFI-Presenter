import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

interface UnsavedChangesDialogProps {
  open: boolean;
  title?: string;
  message?: string;
  saveLabel?: string;
  onKeepEditing: () => void;
  onDiscard: () => void;
  onSaveAndClose?: () => void;
}

/**
 * Reusable confirmation modal shown when closing an edit screen with unsaved changes.
 * Uses native <dialog> top-layer stacking so it can safely appear over other modals.
 */
export const UnsavedChangesDialog: React.FC<UnsavedChangesDialogProps> = ({
  open,
  title = 'Unsaved Changes',
  message = 'You have unsaved changes. Are you sure you want to close without saving?',
  saveLabel = 'Save Changes',
  onKeepEditing,
  onDiscard,
  onSaveAndClose
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="w-[min(92vw,440px)] max-w-[440px] rounded-2xl border border-subtle bg-panel p-0 text-text-primary shadow-2xl"
      onCancel={(e) => {
        // Pressing Escape keeps the user in the editor rather than discarding edits.
        e.preventDefault();
        onKeepEditing();
      }}
    >
      <div className="flex flex-col gap-3.5 px-[22px] py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <AlertTriangle size={17} />
          </div>
          <h2 id={titleId} className="m-0 text-base font-bold">
            {title}
          </h2>
        </div>

        <p className="m-0 text-[0.85rem] leading-[1.45] text-text-secondary">{message}</p>

        <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={onKeepEditing}
            className="rounded-lg border border-subtle bg-panel-elevated px-3.5 py-[7px] text-[0.82rem] font-semibold text-text-primary transition-colors hover:bg-hover"
          >
            Keep Editing
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="rounded-lg border-0 bg-red-600 px-3.5 py-[7px] text-[0.82rem] font-bold text-white transition-colors hover:bg-red-500"
          >
            Discard Changes
          </button>
          {onSaveAndClose && (
            <button
              type="button"
              onClick={onSaveAndClose}
              className="rounded-lg border-0 bg-accent px-3.5 py-[7px] text-[0.82rem] font-bold text-white transition-colors hover:bg-accent-hover"
            >
              {saveLabel}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
};
