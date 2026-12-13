import { useId, type ReactNode } from "react";
import { TableCell } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  ChoicesEditor,
  DateEditor,
  MoneyEditor,
  NumberEditor,
  PercentEditor,
  SelectEditor,
  TextEditor,
  type Editor,
  type Move,
} from "./editors";

/**
 * A body cell that shows its value, or its editor while it's being changed. The table moves focus and handles keys; a
 * cell only says when it's clicked or focused. A changed cell is tinted until it's saved, and a wrong value is
 * outlined, with the reason under it.
 */
export function EditableCell({
  grid,
  colId,
  label,
  editor,
  value,
  active,
  tabStop,
  editing,
  held,
  error,
  className,
  children,
  onActivate,
  onCommit,
  onCancel,
}: {
  /** In a table people can edit, which is a grid. */
  grid: boolean;
  colId: string;
  /** What the cell is called for a screen reader, such as "Value of Opti 2001". */
  label: string;
  editor?: Editor | undefined;
  value: unknown;
  active: boolean;
  tabStop: boolean;
  editing: boolean;
  /** Changed, and not yet saved. */
  held: boolean;
  error?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
  onActivate: (edit: boolean) => void;
  onCommit: (value: unknown, move: Move) => void;
  onCancel: () => void;
}) {
  const errorId = useId();
  let body = children;
  if (editing && editor) {
    const p = { label, commit: onCommit, cancel: onCancel };
    if (editor.type === "text") {
      body = <TextEditor value={value as string | null} maxLength={editor.maxLength} {...p} />;
    } else if (editor.type === "number") {
      body = <NumberEditor value={value as number | string | null} {...p} />;
    } else if (editor.type === "money") {
      body = <MoneyEditor value={value as number | null} exact={editor.exact ?? false} {...p} />;
    } else if (editor.type === "percent") {
      body = <PercentEditor value={value as number | string | null} places={editor.places} {...p} />;
    } else if (editor.type === "choices") {
      body = <ChoicesEditor value={value as string[] | null} options={editor.options} {...p} />;
    } else if (editor.type === "date") {
      body = <DateEditor value={value as string | null} {...p} />;
    } else {
      body = (
        <SelectEditor
          value={value as string | null}
          options={editor.options}
          required={editor.required ?? false}
          {...p}
        />
      );
    }
  }
  return (
    <TableCell
      role={grid ? "gridcell" : undefined}
      data-col={colId}
      tabIndex={editor ? (tabStop ? 0 : -1) : undefined}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      aria-selected={editor ? active : undefined}
      onClick={() => editor && !editing && onActivate(true)}
      onFocus={(e) => editor && e.target === e.currentTarget && !active && onActivate(false)}
      className={cn(
        "relative outline-none",
        editor && "cursor-text",
        editing && "py-1",
        // Over the row's hover and a pinned column's background.
        held && "bg-changed!",
        active && !editing && "shadow-[inset_0_0_0_2px_var(--color-primary)]",
        error && "shadow-[inset_0_0_0_2px_var(--color-destructive)]",
        className,
      )}
    >
      {body}
      {error && !editing && (
        <div id={errorId} className="mt-0.5 text-xs font-medium whitespace-normal text-destructive">
          {error}
        </div>
      )}
    </TableCell>
  );
}
