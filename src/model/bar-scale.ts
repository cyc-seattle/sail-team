// The scale a column's in-cell bars are drawn against.

/** The values a column's bars are drawn against: the least and the most, zero included. */
export interface BarScale {
  min: number;
  max: number;
}

/** The scale for a set of values, from the least below zero to the most above it. */
export const barScale = (values: number[]): BarScale => ({
  min: Math.min(0, ...values),
  max: Math.max(0, ...values),
});
