import { ChevronDownIcon, MoreHorizontalIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChangesBar, type ChangesStatus } from "@/components/changes-bar";
import { validateBy } from "@/components/data-table/checks";
import { DataTable, type DataColumn } from "@/components/data-table/data-table";
import { useDrafts } from "@/components/data-table/use-drafts";
import { Money } from "@/components/plans/money";
import { NoteInfo } from "@/components/plans/note-info";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { refusalOf } from "@/directus/financial-plans";
import { formatDay } from "@/model/dates";
import {
  assetGroups,
  assetName,
  inService,
  isBoat,
  type Asset,
  type AssetGrouping,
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
  make: asset.make,
  model: asset.model,
  identifier: l.identifier,
  registration_number: asset.registration_number,
  value_cents: l.value_cents,
  acquired_on: l.acquired_on,
  note: asset.note,
  location_id: l.location_id,
  boat:
    isBoat(l.kind) && l.boat_class_id
      ? {
          boat_class_id: l.boat_class_id,
          sail_number: l.kind === "sailboat" ? (asset.boat?.sail_number ?? null) : null,
        }
      : null,
});

const text = { type: "text" } as const;

/** Whether CSC no longer has it. */
const gone = (asset: Asset, day: string) => !inService(asset, day) && asset.disposed_on !== null;
const sumValue = (lines: AssetLine[]) => <Money cents={lines.reduce((n, l) => n + (l.value_cents ?? 0), 0)} whole />;

/**
 * The assets, by class or by location, as a table a Catalog Writer changes in place, saved only with the Changes Bar's
 * Save, each changed asset in a request of its own, with its boat details. Ticked rows move to another
 * storage area at once. The ⋯ menu edits the rest in a dialog, disposes of an asset, or deletes one.
 */
export function AssetTable({
  assets,
  show,
  classes,
  areas,
  day,
  showDisposed,
  groupBy,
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
  groupBy: AssetGrouping;
  actions: AssetActions;
  onPick: (kind: "edit" | "dispose" | "delete", asset: Asset) => void;
  onHeldChange: (count: number) => void;
}) {
  const byId = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const { groups, keyOf } = useMemo(() => assetGroups(groupBy, classes, areas), [groupBy, classes, areas]);
  // The table shows groups in the order their first rows come.
  const lines = useMemo(() => {
    const order = new Map(groups.map((g, i) => [g.key, i]));
    return assets.map(lineOf).sort((a, b) => order.get(keyOf(a))! - order.get(keyOf(b))!);
  }, [assets, groups, keyOf]);
  const labelOf = useCallback((key: string) => groups.find((g) => g.key === key)?.label ?? key, [groups]);
  const showLine = useCallback((l: AssetLine) => show(byId.get(l.id)!), [show, byId]);
  const nameOf = useCallback(
    (l: AssetLine) =>
      assetName(
        {
          ...byId.get(l.id)!,
          name: l.name,
          boat: l.boat_class_id
            ? { id: "", boat_class_id: l.boat_class_id, sail_number: byId.get(l.id)!.boat?.sail_number ?? null }
            : null,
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

  const drafts = useDrafts(
    lines,
    useMemo(() => validateBy(columns), [columns]),
  );
  const [status, setStatus] = useState<ChangesStatus>({ kind: "idle" });
  useEffect(() => onHeldChange(drafts.count), [drafts.count, onHeldChange]);
  const save = async () => {
    setStatus({ kind: "saving" });
    for (const { saved, next } of drafts.changes()) {
      const asset = byId.get(saved.id)!;
      try {
        await actions.onUpdate(asset, inputOf(asset, next));
        drafts.drop(saved.id);
      } catch (error) {
        setStatus({ kind: "failed", reason: `${nameOf(next)}: ${refusalOf(error)}` });
        return;
      }
    }
    setStatus({ kind: "idle" });
  };

  return (
    <>
      <DataTable
        label="Assets"
        rows={lines}
        show={showLine}
        columns={columns}
        groupBy={keyOf}
        groupLabel={labelOf}
        rowLabel={nameOf}
        edits={actions.canUpdate ? drafts : undefined}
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
      />
      <ChangesBar
        count={drafts.count}
        errors={drafts.errorCount}
        status={status}
        onSave={() => void save()}
        onDiscard={() => {
          drafts.discard();
          setStatus({ kind: "idle" });
        }}
      />
    </>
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
