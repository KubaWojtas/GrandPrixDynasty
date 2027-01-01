import type { CareerInfo } from './careers';

/** Careers in an account: what is there, and how it compares with this browser. */

/** A career in the account. `revision` goes up by one with every save, so two devices never overwrite each other unseen. */
export type AccountCareer = Omit<CareerInfo, 'cloud'> & { revision: number };

/** Where a career is, seen from this browser. */
export type AccountStatus = 'here' | 'saved' | 'newer-here' | 'newer-there' | 'both' | 'there';
export const STATUS_LABELS: Readonly<Record<AccountStatus, string>> = {
  here: 'Only in this browser', saved: 'Saved in your account', 'newer-here': 'Newer here than in your account',
  'newer-there': 'Newer in your account', both: 'Two different versions', there: 'Only in your account',
};

export function accountStatus(local: CareerInfo | null, there: AccountCareer | null, userId: string): AccountStatus {
  if (!local) return 'there';
  if (!there) return 'here';
  const link = local.cloud?.account === userId ? local.cloud : null;
  // Without a link, for example after a sign-in on a restored browser, the same moment means the same career.
  if (!link) return local.playedAt === there.playedAt && local.name === there.name ? 'saved' : 'both';
  const here = local.playedAt !== link.playedAt || local.name !== link.name, changedThere = there.revision !== link.revision;
  return here ? changedThere ? 'both' : 'newer-here' : changedThere ? 'newer-there' : 'saved';
}

export const PASSWORD_LENGTH = 12;
