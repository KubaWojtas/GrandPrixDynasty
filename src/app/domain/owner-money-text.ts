/** A sum in a mail from the owner. */
export const costText = (amount: number): string => `€${(amount / 1_000_000).toFixed(1)}m`;
