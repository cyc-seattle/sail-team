import { ChevronDownIcon, MoreHorizontalIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { DataTable, type DataColumn, type RowChange } from "@/components/data-table/data-table";
import { Money } from "@/components/plans/money";
import { NoteInfo } from "@/components/plans/note-info";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { refusalOf } from "@/directus/financial-plans";
import { formatDay } from "@/model/dates";
import {
  assetKinds,
  assetName,
  inService,
  isBoat,
  type Asset,
  type AssetInput,
  type AssetKind,
  type BoatClass,
  type StorageArea,
} from "@/model/inventory";
import type { AssetActions } from "./asset-list";

/** An asset as one row of the table, its boat details flattened. */
interface AssetLine {
  id: string;
  kind: AssetKind;
  name: string | null;
  boat_class_id: string | null;
  sail_number: string | null;
  make: string | null;
  model: string | null;
  identifier: string | null;
  location_id: string | null;
  acquired_on: string | null;
  disposed_on: string | null;
  value_cents: number | null;
  note: string | null;
}

const lineOf = (a: Asset): AssetLine => ({
  id: a.id,
  kind: a.kind,
  name: a.name,
  boat_class_id: a.boat?.boat_class_id ?? null,
  sail_number: a.boat?.sail_number ?? null,
  make: a.make,
  model: a.model,
  identifier: a.identifier,
  location_id: a.location_id,
  acquired_on: a.acquired_on,
  disposed_on: a.disposed_on,
  value_cents: a.value_cents,
  note: a.note,
});

/** A changed row as what Directus takes, keeping what the table doesn't show from the asset. */
const inputOf = (asset: Asset, l: AssetLine): AssetInput => ({
  kind: l.kind,
  name: l.name,
  make: l.make,
  model: isBoat(l.kind) ? null : l.model,
  identifier: l.identifier,
  registration_number: asset.registration_number,
  value_cents: l.value_cents,
  acquired_on: l.acquired_on,
  note: asset.note,
  location_id: l.location_id,
  boat:
    isBoat(l.kind) && l.boat_class_id
      ? { boat_class_id: l.boat_class_id, sail_number: l.kind === "sailboat" ? l.sail_number : null }
      : null,
});

const text = { type: "text" } as const;

/** Whether CSC no longer has it. */
const gone = (asset: Asset, day: string) => !inService(asset, day) && asset.disposed_on !== null;
const sumValue = (lines: AssetLine[]) => <Money cents={lines.reduce((n, l) => n + (l.value_cents ?? 0), 0)} whole />;

/**
 * The assets, by kind, as a table a Catalog Writer changes in place, saved only with Save. Ticked rows move to another
 * storage area at once. The ⋯ menu edits the rest in a dialog, disposes of an asset, or deletes one.
 */
export function AssetTable({
  assets,
  show,
  classes,
  areas,
  day,
  showDisposed,
  actions,
  onPick,
  onHeldChange,
}: {
  /** Every asset, so changes to ones filtered out are kept. */
  assets: Asset[];
  show: (asset: Asset) => boolean;
  classes: BoatClass[];
  areas: StorageArea[];
  day: string;
  showDisposed: boolean;
  actions: AssetActions;
  onPick: (kind: "edit" | "dispose" | "delete", asset: Asset) => void;
  onHeldChange: (count: number) => void;
}) {
  const byId = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const lines = useMemo(() => assets.map(lineOf), [assets]);
  const showLine = useCallback((l: AssetLine) => show(byId.get(l.id)!), [show, byId]);
  const nameOf = useCallback(
    (l: AssetLine) =>
      assetName(
        {
          ...byId.get(l.id)!,
          name: l.name,
          boat: l.boat_class_id ? { id: "", boat_class_id: l.boat_class_id, sail_number: l.sail_number } : null,
        },
        classes,
      ),
    [byId, classes],
  );
  const columns = useMemo((): DataColumn<AssetLine>[] => {
    const className = (id: string | null) => classes.find((c) => c.id === id)?.name ?? "";
    const areaName = (id: string | null) => areas.find((a) => a.id === id)?.name ?? "";
    return [
      {
        id: "name",
        header: "Name",
        pinned: true,
        className: "font-medium",
        sortValue: nameOf,
        editor: () => text,
        render: (l) => (
          <span className="inline-flex items-center gap-1">
            {nameOf(l)}
            {/* Opening the note doesn't start changing the name. */}
            <span onClick={(e) => e.stopPropagation()}>
              <NoteInfo note={l.note} label={`Note on ${nameOf(l)}`} />
            </span>
          </span>
        ),
      },
      {
        id: "boat_class_id",
        header: "Boat class",
        sortValue: (l) => className(l.boat_class_id),
        render: (l) => className(l.boat_class_id),
        editor: (l) =>
          isBoat(l.kind)
            ? { type: "select", required: true, options: classes.map((c) => ({ value: c.id, label: c.name })) }
            : undefined,
      },
      {
        id: "sail_number",
        header: "Sail no.",
        className: "tabular-nums",
        editor: (l) => (l.kind === "sailboat" ? text : undefined),
      },
      { id: "make", header: "Make", editor: () => text },
      { id: "model", header: "Model", editor: (l) => (isBoat(l.kind) ? undefined : text) },
      { id: "identifier", header: "Serial no.", className: "tabular-nums", editor: () => text },
      {
        id: "location_id",
        header: "Location",
        sortValue: (l) => areaName(l.location_id),
        render: (l) => areaName(l.location_id),
        editor: () => ({ type: "select", options: areas.map((a) => ({ value: a.id, label: a.name })) }),
      },
      {
        id: "acquired_on",
        header: "Acquired",
        className: "tabular-nums",
        render: (l) => l.acquired_on && formatDay(l.acquired_on),
        editor: () => ({ type: "date" }),
      },
      ...(showDisposed
        ? [
            {
              id: "disposed_on",
              header: "Disposed",
              className: "tabular-nums",
              render: (l: AssetLine) => l.disposed_on && formatDay(l.disposed_on),
            } satisfies DataColumn<AssetLine>,
          ]
        : []),
      {
        id: "value_cents",
        header: "Value",
        numeric: true,
        render: (l) => l.value_cents !== null && <Money cents={l.value_cents} whole />,
        editor: () => ({ type: "money" }),
        validate: (v) => (typeof v === "number" && v < 0 ? "Can't be negative" : null),
        total: sumValue,
      },
    ];
  }, [classes, areas, nameOf, showDisposed]);

  const saveRow = async ({ saved, next }: RowChange<AssetLine>) => {
    const asset = byId.get(saved.id)!;
    await actions.onUpdate(asset, inputOf(asset, next));
  };

  return (
    <DataTable
      label="Assets"
      rows={lines}
      show={showLine}
      columns={columns}
      groupBy={(l) => l.kind}
      groupLabel={(kind) => assetKinds.find((k) => k.kind === kind)?.plural ?? kind}
      rowLabel={nameOf}
      editable={actions.canUpdate}
      rowClassName={(l) => (gone(byId.get(l.id)!, day) ? "text-muted-foreground" : undefined)}
      rowActions={(l) => (
        <AssetMenu asset={byId.get(l.id)!} name={nameOf(l)} day={day} actions={actions} onPick={onPick} />
      )}
      bulkActions={(ids, set) => (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
            Move to…
            <ChevronDownIcon aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Move to</DropdownMenuLabel>
              {areas.map((a) => (
                <DropdownMenuItem key={a.id} onClick={() => ids.forEach((id) => set(id, "location_id", a.id))}>
                  {a.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      empty={
        <p className="text-sm text-muted-foreground">{assets.length === 0 ? "No assets yet." : "No assets match."}</p>
      }
      reasonOf={refusalOf}
      onSaveRow={saveRow}
      onHeldChange={onHeldChange}
    />
  );
}

/** An asset's ⋯ menu: Edit, Dispose of or Bring back, and Delete, as the person's permissions allow. */
function AssetMenu({
  asset,
  name,
  day,
  actions,
  onPick,
}: {
  asset: Asset;
  name: string;
  day: string;
  actions: AssetActions;
  onPick: (kind: "edit" | "dispose" | "delete", asset: Asset) => void;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const items: { key: "edit" | "dispose" | "return" | "delete"; label: string }[] = [
    ...(actions.canUpdate ? [{ key: "edit" as const, label: "Edit" }] : []),
    ...(actions.canUpdate
      ? gone(asset, day)
        ? [{ key: "return" as const, label: "Bring back" }]
        : [{ key: "dispose" as const, label: "Dispose of" }]
      : []),
    ...(actions.canDelete ? [{ key: "delete" as const, label: "Delete" }] : []),
  ];
  const label = `More for ${name}`;
  return (
    <>
      {failed && (
        <span role="alert" className="mr-2 text-sm text-destructive">
          {failed}
        </span>
      )}
      {items.length > 0 && (
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger
              render={
                <DropdownMenuTrigger
                  render={<Button variant="ghost" size="icon" className="size-tap md:size-8" aria-label={label} />}
                />
              }
            >
              <MoreHorizontalIcon aria-hidden />
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end">
            {items.map((item) => (
              <DropdownMenuItem
                key={item.key}
                variant={item.key === "delete" ? "destructive" : "default"}
                onClick={() => {
                  if (item.key === "return") {
                    setFailed(null);
                    actions.onDispose(asset, null).catch((error) => setFailed(refusalOf(error)));
                    return;
                  }
                  onPick(item.key, asset);
                }}
              >
                {item.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );
}
