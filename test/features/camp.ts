import { asAdmin, newRunId } from "./support";

// A made-up program to offer, for Catalog's sessions journeys, with the form, sessions and offerings a scenario adds
// for it. Each is named for the run, so a later run can find and delete what an earlier one left.

const prefix = "Journey camp ";

const byName = (name: string) => encodeURIComponent(JSON.stringify({ name: { _starts_with: name } }));

/** Deletes everything named for `run`: offerings first, since they hold their session and product. */
async function deleteRun(run: string): Promise<void> {
  const products: { id: string }[] = await asAdmin("GET", `/items/products?filter=${byName(run)}&fields=id&limit=-1`);
  for (const { id } of products) {
    const filter = encodeURIComponent(JSON.stringify({ product_id: { _eq: id } }));
    for (const table of ["offerings", "programs"]) {
      const rows: { id: string }[] = await asAdmin("GET", `/items/${table}?filter=${filter}&fields=id&limit=-1`);
      for (const row of rows) {
        await asAdmin("DELETE", `/items/${table}/${row.id}`);
      }
    }
    await asAdmin("DELETE", `/items/products/${id}`);
  }
  for (const table of ["sessions", "registration_forms", "accounts"]) {
    const rows: { id: string }[] = await asAdmin("GET", `/items/${table}?filter=${byName(run)}&fields=id&limit=-1`);
    for (const row of rows) {
      await asAdmin("DELETE", `/items/${table}/${row.id}`);
    }
  }
}

export class Camp {
  private readonly run = `${prefix}${newRunId()}`;
  /** The program's name, which is also its product's. */
  readonly program = `${this.run} Guppies`;
  /** The registration form a scenario adds. */
  readonly form = `${this.run} Summer`;
  /** The session a scenario adds, named for the run so it's told from others named Week 1. */
  readonly session = `${this.run} Week 1`;

  /** Adds the program, with a revenue account of its own, since it's in no program area. */
  async setUp(): Promise<void> {
    const account = await asAdmin("POST", "/items/accounts", {
      number: `J${newRunId()}`,
      name: `${this.run} revenue`,
      type: "revenue",
      default_function: "program",
      retired: false,
    });
    const product = await asAdmin("POST", "/items/products", {
      name: this.program,
      kind: "program",
      revenue_account_id: account.id,
    });
    await asAdmin("POST", "/items/programs", { name: this.program, product_id: product.id });
  }

  async cleanUp(): Promise<void> {
    await deleteRun(this.run);
  }
}

/** Deletes what earlier runs made and never cleaned up. */
export async function cleanUpStaleCamps(): Promise<void> {
  await deleteRun(prefix);
}
