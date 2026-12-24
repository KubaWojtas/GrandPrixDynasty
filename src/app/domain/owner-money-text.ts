/** A sum in a mail from the owner. */
export const costText = (amount: number): string => `€${(amount / 1_000_000).toFixed(1)}m`;
/** Nobody can finish better than first. */
export const placeText = (place: number): string => place === 1 ? 'P1' : `P${place} or better`;
/** A payment for one race is too small for one decimal. */
export const paymentText = (amount: number): string => `€${(amount / 1_000_000).toFixed(2)}m`;
