import { asAdmin, newRunId } from "./support";

// A made-up camp, for the offerings and Clubspot journeys: a program, a Clubspot camp with one session and the
// program's class in it, and the catalog's session and offering for them. Each is named for the run, so a later run
// can find and delete what an earlier one left.

const prefix = "Journey camp ";

const byName = (name: string) => encodeURIComponent(JSON.stringify({ name: { _starts_with: name } }));
const byField = (field: string, value: string) => encodeURIComponent(JSON.stringify({ [field]: { _eq: value } }));

async function deleteWhere(table: string, filter: string): Promise<void> {
  const rows: { id: string }[] = await asAdmin("GET", `/items/${table}?filter=${filter}&fields=id&limit=-1`);
  for (const row of rows) {
    await asAdmin("DELETE", `/items/${table}/${row.id}`);
  }
}

/** Deletes everything named for `run`, what holds a row before the row it holds. */
async function deleteRun(run: string): Promise<void> {
  const products: { id: string }[] = await asAdmin("GET", `/items/products?filter=${byName(run)}&fields=id&limit=-1`);
  for (const { id } of products) {
    await deleteWhere("offerings", byField("product_id", id));
    await deleteWhere("programs", byField("product_id", id));
  }
  await deleteWhere("sessions", byName(run));
  await deleteWhere("terms", byName(run));
  const camps: { id: string }[] = await asAdmin(
    "GET",
    `/items/clubspot_camps?filter=${byName(run)}&fields=id&limit=-1`,
  );
  for (const { id } of camps) {
    const sessions: { id: string }[] = await asAdmin(
      "GET",
      `/items/clubspot_sessions?filter=${byField("camp_id", id)}&fields=id&limit=-1`,
    );
    for (const s of sessions) {
      await deleteWhere("clubspot_entry_caps", byField("session_id", s.id));
      await deleteWhere("clubspot_session_classes", byField("session_id", s.id));
    }
    await deleteWhere("clubspot_sessions", byField("camp_id", id));
    await deleteWhere("clubspot_classes", byField("camp_id", id));
    await asAdmin("DELETE", `/items/clubspot_camps/${id}`);
  }
  for (const table of ["products", "accounts"]) {
    await deleteWhere(table, byName(run));
  }
}

export class Camp {
  private readonly run = `${prefix}${newRunId()}`;
  /** The program's name, which is also its product's and its Clubspot class's. */
  readonly program = `${this.run} Guppies`;
  /** The camp's name in Clubspot. */
  readonly name = `${this.run} Summer`;
  /** The session's name, in the catalog and in Clubspot. */
  readonly session = `${this.run} Week 1`;
  /** The camp's id in Clubspot. */
  readonly campId = `jc${newRunId()}`;

  /**
   * Makes the program, and the camp in Clubspot with one session, Jun 21 to 25, 2027, that offers its class with a cap
   * of `cap`. Then the catalog's session in that camp, and the program's offering in it for `capacity` sailors.
   */
  async setUp({ cap, capacity }: { cap: number; capacity: number }): Promise<void> {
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

    const sessionId = `${this.campId}-s`;
    const classId = `${this.campId}-c`;
    await asAdmin("POST", "/items/clubspot_camps", {
      id: this.campId,
      name: this.name,
      start_date: "2027-06-21",
      end_date: "2027-06-25",
      archived: false,
      public: true,
      registration_closed: false,
      hide_spots_left: false,
      quiet_runs: 0,
    });
    await asAdmin("POST", "/items/clubspot_sessions", {
      id: sessionId,
      camp_id: this.campId,
      name: this.session,
      start_date: "2027-06-21",
      end_date: "2027-06-25",
      archived: false,
    });
    await asAdmin("POST", "/items/clubspot_classes", { id: classId, camp_id: this.campId, name: this.program });
    await asAdmin("POST", "/items/clubspot_session_classes", {
      id: `${sessionId}|${classId}`,
      session_id: sessionId,
      class_id: classId,
    });
    await asAdmin("POST", "/items/clubspot_entry_caps", {
      id: `${sessionId}|${classId}|cap`,
      session_id: sessionId,
      class_id: classId,
      cap,
    });

    const session = await asAdmin("POST", "/items/sessions", {
      name: this.session,
      starts_on: "2027-06-21",
      ends_on: "2027-06-25",
      clubspot_camp_id: this.campId,
      clubspot_session_id: sessionId,
    });
    // Every offering is in a term (cyc-seattle/platform#457): here, one named for the run.
    const term = await asAdmin("POST", "/items/terms", {
      year: 2027,
      name: `${this.run} term`,
      starts_on: "2027-01-01",
      ends_on: "2027-12-31",
    });
    await asAdmin("POST", "/items/offerings", {
      product_id: product.id,
      session_id: session.id,
      term_id: term.id,
      price_cents: 39_500,
      capacity,
      clubspot_class_id: classId,
    });
  }

  async cleanUp(): Promise<void> {
    await deleteRun(this.run);
  }
}

/** Deletes what earlier runs made and never cleaned up. */
export async function cleanUpStaleCamps(): Promise<void> {
  await deleteRun(prefix);
}
