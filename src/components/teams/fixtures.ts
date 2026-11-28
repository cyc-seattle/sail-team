// Made-up race teams for the stories. Never real club members.
import { buildRaceTeams, type TeamCrew, type TeamOffering } from "@/model/teams";

export const teams = buildRaceTeams(
  [
    { id: "doublehanded", name: "Doublehanded Race Team", parent_id: null, sort: 1 },
    { id: "j-pod", name: "J-Pod", parent_id: "doublehanded", sort: 1 },
    { id: "k-pod", name: "K-Pod", parent_id: "doublehanded", sort: 2 },
    { id: "opti", name: "Opti Race Team", parent_id: null, sort: 2 },
    { id: "laser", name: "Laser Race Team", parent_id: null, sort: 3 },
  ],
  [
    {
      id: "rt-doublehanded",
      program_group_id: "doublehanded",
      google_group: { email: "doublehanded@example.org", name: "Doublehanded Race Team" },
    },
    { id: "rt-j-pod", program_group_id: "j-pod", google_group: { email: "j-pod@example.org", name: "J-Pod" } },
    { id: "rt-k-pod", program_group_id: "k-pod" },
    { id: "rt-opti", program_group_id: "opti", google_group: { email: "opti-team@example.org", name: "Opti" } },
    { id: "rt-laser", program_group_id: "laser" },
  ],
);

export const doublehanded = teams[0]!;
export const jPod = doublehanded.pods[0]!;

export const crew: TeamCrew[] = [
  { id: "t1", position: "Head Coach", name: "Riley Kim" },
  { id: "t2", position: "Parent Coordinator", name: "Casey Nguyen" },
  { id: "t3", position: "Parent Coordinator", name: "Jo Tack" },
];

export const offerings: TeamOffering[] = [
  { id: "o1", program: "J-Pod", name: "Fall", startsOn: "2026-09-08", endsOn: "2026-12-10" },
  { id: "o3", program: "J-Pod", name: "Spring", startsOn: "2027-03-01", endsOn: "2027-05-30" },
  { id: "o2", program: "K-Pod", name: "Fall", startsOn: "2026-09-08", endsOn: "2026-12-10" },
];
