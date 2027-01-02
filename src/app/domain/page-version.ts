/**
 * Whether this page is older than the game that is online now. A build names its main script after what is in it, so another name is another version.
 */
const mainScript = (html: string): string => /\bmain-\w+\.js/.exec(html)?.[0] ?? '';

/** `own` are the scripts this page runs, `online` the start page as it is now. Unsure, such as on a development server, is not outdated. */
export function isOutdated(own: string, online: string): boolean {
  const mine = mainScript(own), now = mainScript(online);
  return !!mine && !!now && mine !== now;
}
/** Asks the site. Without a connection there is nothing to tell. */
export async function pageOutdated(): Promise<boolean> {
  try {
    const answer = await fetch(document.baseURI, { cache: 'no-cache' });
    return answer.ok && isOutdated(Array.from(document.scripts, script => script.src).join(' '), await answer.text());
  } catch { return false; }
}
