/** The browser tab's title for a page, such as "Planning > 2027 Plan | CYC Sail Team". Home's path is empty. */
export function pageTitle(path: string[]): string {
  return path.length === 0 ? "CYC Sail Team" : `${path.join(" > ")} | CYC Sail Team`;
}
