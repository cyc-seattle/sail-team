import { SearchIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NO_SCHOOL, withFilters, type RosterFilters, type TeamRoster } from "@/model/roster";

export interface RosterFilterBarProps {
  /** The team the roster is on. */
  team: TeamRoster;
  schools: string[];
  filters: RosterFilters;
  onChange: (filters: RosterFilters) => void;
}

const ALL = "all";

/** The division picker, the search by name, and the school filter above a team's roster. */
export function RosterFilterBar({ team, schools, filters, onChange }: RosterFilterBarProps) {
  // The box keeps its own text, so a slow address update never undoes a keystroke.
  const [q, setQ] = useState(filters.q ?? "");
  const divisionItems = [
    { value: ALL, label: "All divisions" },
    ...team.divisions.map((d) => ({ value: d.id, label: d.name })),
  ];
  const schoolItems = [
    { value: ALL, label: "All schools" },
    ...schools.map((school) => ({ value: school, label: school })),
    { value: NO_SCHOOL, label: "School not on file" },
  ];
  const filtered = Boolean(filters.division || filters.school || filters.q);

  return (
    <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
      {team.divisions.length > 1 && (
        <Select
          items={divisionItems}
          value={filters.division ?? ALL}
          onValueChange={(value) => {
            const picked = String(value ?? ALL);
            onChange(withFilters(filters, { division: picked !== ALL && picked }));
          }}
        >
          <SelectTrigger
            aria-label="Division"
            className="w-full data-[size=default]:h-tap md:w-56 md:data-[size=default]:h-8"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {divisionItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <InputGroup className="h-tap md:h-8 md:max-w-xs">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          placeholder="Find a sailor or guardian"
          aria-label="Find a sailor or guardian"
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
            onChange(withFilters(filters, { q: event.target.value.trim() }));
          }}
        />
      </InputGroup>
      <Select
        items={schoolItems}
        value={filters.school ?? ALL}
        onValueChange={(value) => {
          const picked = String(value ?? ALL);
          onChange(withFilters(filters, { school: picked !== ALL && picked }));
        }}
      >
        <SelectTrigger
          aria-label="School"
          className="w-full data-[size=default]:h-tap md:w-56 md:data-[size=default]:h-8"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {schoolItems.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {filtered && (
        <Button
          variant="ghost"
          className="h-tap self-end md:h-8 md:self-auto"
          onClick={() => {
            setQ("");
            onChange(withFilters({}, { team: filters.team }));
          }}
        >
          Clear filters
        </Button>
      )}
    </div>
  );
}
