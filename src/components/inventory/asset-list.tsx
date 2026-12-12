import { useBlocker } from "@tanstack/react-router";
import { PlusIcon, SearchIcon } from "lucide-react";
import { useCallback, useId, useMemo, useState, type FormEvent } from "react";
import { DatePicker } from "@/components/date-picker";
import { LabeledSwitch } from "@/components/labeled-switch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { refusalOf } from "@/directus/financial-plans";
import {
  assetKinds,
  assetName,
  sortAssets,
  sortClasses,
  type Asset,
  type AssetGrouping,
  type AssetInput,
  type BoatClass,
  type StorageArea,
} from "@/model/inventory";
import { AssetDialog } from "./asset-dialog";
import { AssetTable } from "./asset-table";

export interface AssetActions {
  /** What the person may do, from `/permissions/me`. Directus still checks each request. */
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onCreate: (input: AssetInput) => Promise<void>;
  onUpdate: (asset: Asset, input: AssetInput) => Promise<void>;
  /** Records the day it went, or clears it, `null`, to bring it back. */
  onDispose: (asset: Asset, on: string | null) => Promise<void>;
  onDelete: (asset: Asset) => Promise<void>;
}

const ALL = "all";

function Filter({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select items={items} value={value} onValueChange={(v) => onChange(String(v ?? ALL))}>
      <SelectTrigger aria-label={label} className="w-full data-[size=default]:h-tap md:w-44 md:data-[size=default]:h-8">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Whether `asset` has `q` in its name, sail number, make, model, or numbers. */
function found(asset: Asset, classes: BoatClass[], q: string): boolean {
  const words = [
    assetName(asset, classes),
    asset.boat?.sail_number,
    asset.make,
    asset.model,
    asset.identifier,
    asset.registration_number,
  ];
  return words.some((w) => w?.toLowerCase().includes(q));
}

type Pending = { kind: "edit" | "dispose" | "delete"; asset: Asset } | { kind: "add" };

/**
 * Every boat, motor, and piece of equipment CSC owns, by class or by location, with each group's value and the total.
 * Filter by kind and class, or find one by name or number. What CSC no longer has shows only when turned on. A Catalog Writer adds and
 * edits assets here, records when one went, and deletes one entered by mistake.
 */
export function AssetList({
  assets,
  classes,
  areas,
  day,
  actions,
}: {
  assets: Asset[];
  classes: BoatClass[];
  /** Where assets are kept. */
  areas: StorageArea[];
  /** Today, `YYYY-MM-DD`, to tell what CSC still has. */
  day: string;
  actions: AssetActions;
}) {
  const [groupBy, setGroupBy] = useState<AssetGrouping>("class");
  const [kind, setKind] = useState(ALL);
  const [classId, setClassId] = useState(ALL);
  const [q, setQ] = useState("");
  const [showDisposed, setShowDisposed] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const sortedClasses = sortClasses(classes);
  const needle = q.trim().toLowerCase();
  const sorted = useMemo(() => sortAssets(assets, classes), [assets, classes]);
  const show = useCallback(
    (a: Asset) =>
      (kind === ALL || a.kind === kind) &&
      (classId === ALL || a.boat?.boat_class_id === classId) &&
      (showDisposed || a.disposed_on === null || a.disposed_on > day) &&
      (!needle || found(a, classes, needle)),
    [kind, classId, showDisposed, day, needle, classes],
  );
  const [held, setHeld] = useState(0);
  useBlocker({
    shouldBlockFn: () => !window.confirm("Leave without saving your changes?"),
    enableBeforeUnload: held > 0,
    disabled: held === 0,
  });
  const close = () => setPending(null);

  return (
    <section aria-label="Assets" className="grid gap-4">
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <InputGroup className="h-tap md:h-8 md:max-w-56">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder="Find by name or number"
            aria-label="Find by name or number"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </InputGroup>
        <Filter
          label="Kind"
          items={[{ value: ALL, label: "All kinds" }, ...assetKinds.map((k) => ({ value: k.kind, label: k.plural }))]}
          value={kind}
          onChange={setKind}
        />
        <Filter
          label="Boat class"
          items={[{ value: ALL, label: "All classes" }, ...sortedClasses.map((c) => ({ value: c.id, label: c.name }))]}
          value={classId}
          onChange={setClassId}
        />
        <Filter
          label="Group by"
          items={[
            { value: "class", label: "Group by class" },
            { value: "location", label: "Group by location" },
          ]}
          value={groupBy}
          onChange={(v) => setGroupBy(v as AssetGrouping)}
        />
        <LabeledSwitch label="Show disposed" checked={showDisposed} onChange={setShowDisposed} />
        {actions.canCreate && (
          <Button className="h-tap md:ml-auto md:h-8" onClick={() => setPending({ kind: "add" })}>
            <PlusIcon aria-hidden />
            Add asset
          </Button>
        )}
      </div>
      <AssetTable
        assets={sorted}
        show={show}
        classes={classes}
        areas={areas}
        day={day}
        showDisposed={showDisposed}
        groupBy={groupBy}
        actions={actions}
        onPick={(kind, asset) => setPending({ kind, asset })}
        onHeldChange={setHeld}
      />
      <AssetDialog
        open={pending?.kind === "add" || pending?.kind === "edit"}
        onOpenChange={(open) => !open && close()}
        asset={pending && pending.kind !== "add" ? pending.asset : null}
        classes={sortedClasses}
        areas={areas}
        onSave={(input) =>
          pending?.kind === "edit" ? actions.onUpdate(pending.asset, input) : actions.onCreate(input)
        }
      />
      <DisposeDialog
        asset={pending?.kind === "dispose" ? pending.asset : null}
        name={pending && pending.kind !== "add" ? assetName(pending.asset, classes) : ""}
        day={day}
        onClose={close}
        onDispose={actions.onDispose}
      />
      <DeleteDialog
        asset={pending?.kind === "delete" ? pending.asset : null}
        name={pending && pending.kind !== "add" ? assetName(pending.asset, classes) : ""}
        onClose={close}
        onDelete={actions.onDelete}
      />
    </section>
  );
}

/** Asks the day CSC sold, scrapped, or gave an asset away. It stays on the list, shown with Show disposed. */
function DisposeDialog({
  asset,
  name,
  day,
  onClose,
  onDispose,
}: {
  asset: Asset | null;
  name: string;
  day: string;
  onClose: () => void;
  onDispose: AssetActions["onDispose"];
}) {
  const [date, setDate] = useState(day);
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "failed"; reason: string }>({
    kind: "idle",
  });
  const id = useId();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState({ kind: "saving" });
    try {
      await onDispose(asset!, date);
      onClose();
    } catch (error) {
      setState({ kind: "failed", reason: refusalOf(error) });
    }
  };
  return (
    <Dialog
      open={asset !== null}
      onOpenChange={(open) => {
        if (open) {
          return;
        }
        onClose();
        setDate(day);
        setState({ kind: "idle" });
      }}
    >
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Dispose of {name}?</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor={id}>Sold, scrapped, or given away on</Label>
            <DatePicker id={id} value={date} onChange={(d) => d && setDate(d)} required />
          </div>
          {state.kind === "failed" && (
            <p role="alert" className="text-sm text-destructive">
              {state.reason}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" disabled={state.kind === "saving" || !date}>
              {state.kind === "saving" ? "Working…" : "Dispose of"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Asks before deleting an asset, which is for one entered by mistake. */
function DeleteDialog({
  asset,
  name,
  onClose,
  onDelete,
}: {
  asset: Asset | null;
  name: string;
  onClose: () => void;
  onDelete: AssetActions["onDelete"];
}) {
  const [state, setState] = useState<"idle" | "working" | "failed">("idle");
  return (
    <Dialog
      open={asset !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
          setState("idle");
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>
            This can&apos;t be undone. If it was sold or scrapped, use Dispose of instead.
          </DialogDescription>
        </DialogHeader>
        {state === "failed" && (
          <p role="alert" className="text-sm text-destructive">
            That didn&apos;t work. Try again.
          </p>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button
            variant="destructive"
            disabled={state === "working"}
            onClick={async () => {
              setState("working");
              try {
                await onDelete(asset!);
                onClose();
                setState("idle");
              } catch {
                setState("failed");
              }
            }}
          >
            {state === "working" ? "Working…" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
