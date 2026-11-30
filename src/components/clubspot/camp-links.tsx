import { ExternalLinkIcon, MoreHorizontalIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { campStatus, clubspotEntriesUrl, clubspotFormUrl, type ClubspotCamp } from "@/model/sessions";

const variants = { Open: "default", Scheduled: "secondary", Closed: "outline", Archived: "outline" } as const;

/** Whether a camp takes registrations: Open, Scheduled, Closed, or Archived. */
export function CampStatusBadge({ camp }: { camp: ClubspotCamp }) {
  const status = campStatus(camp);
  return <Badge variant={variants[status]}>{status}</Badge>;
}

const links = (camp: ClubspotCamp) => [
  { label: "View entries", href: clubspotEntriesUrl(camp.id) },
  { label: "Open registration form", href: clubspotFormUrl(camp.id) },
];

/** A camp's entries and its registration form in Clubspot, as buttons, for its page's header. */
export function CampLinks({ camp }: { camp: ClubspotCamp }) {
  return (
    <>
      {links(camp).map((l) => (
        <a
          key={l.label}
          href={l.href}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "outline" })}
        >
          {l.label}
          <ExternalLinkIcon aria-hidden />
        </a>
      ))}
    </>
  );
}

/** The same links, behind a ⋯ button at the end of a camp's row. */
export function CampLinksMenu({ camp }: { camp: ClubspotCamp }) {
  const label = `More for ${camp.name}`;
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon" className="size-8" aria-label={label} />}
            />
          }
        >
          <MoreHorizontalIcon aria-hidden />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        {links(camp).map((l) => (
          <DropdownMenuItem key={l.label} render={<a href={l.href} target="_blank" rel="noreferrer" />}>
            {l.label}
            <ExternalLinkIcon aria-hidden className="ml-auto" />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
