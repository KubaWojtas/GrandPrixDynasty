import { clearCareer, dropCopies, isValidCareerSaveText, placeCareer, SAVE_KEY } from '../domain/save-load';
import { CAREER_NAME_LENGTH, CURRENT_CAREER_KEY, holdsCareer, newSlotId, otherCareers, putAway, readCurrent, writeCurrent, type CareerInfo } from '../domain/careers';
import { readHomeSummary, REPLACE_CAREER_KEY, writeHomeSummary } from '../domain/home-summary';
import type { AppComponent } from '../app.component';

const NO_ROOM = 'This browser could not put your career away, so nothing was changed. To make room, export a backup and delete a career.';
/** Which career was put away, and when it last changed. */
const stamp = () => { const current = readCurrent(localStorage); return current ? `${current.id} ${current.playedAt}` : 'none'; };

/**
 * Several careers next to each other: open another one, start or import one, rename and delete.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class CareersFeature {
  /** Another tab opened a different career, so what this tab plays must not be saved over it. */
  openElsewhere(this: AppComponent): boolean { const stored = readCurrent(localStorage); return !!stored && stored.id !== this.careerSlotId; }

  reloadGame(this: AppComponent): void { window.location.reload(); }

  /** After a save: which career it was, and when it last changed. */
  noteCurrentCareer(this: AppComponent, changed: boolean): void {
    if (!this.careerStarted && !this.freeAgent) return;
    const stored = readCurrent(localStorage);
    if (stored && !changed) return;
    this.careerSlotId ||= newSlotId();
    try { writeCurrent(localStorage, { id: this.careerSlotId, name: stored?.name ?? '', playedAt: new Date().toISOString() }); }
    catch { /* No room for the note: the career itself is saved. */ }
  }

  /** Runs one change of career at a time, with saving off. When it fails, the career that was open goes on. */
  async changeCareer(this: AppComponent, problem: string, change: () => Promise<void>): Promise<void> {
    if (this.changingCareer) return;
    const savingWasOff = this.careerResetInProgress;
    this.stopAutoRace();
    if (!savingWasOff) this.save();
    this.changingCareer = true; this.careerResetInProgress = true;
    try { await change(); window.location.reload(); }
    catch {
      this.careerResetInProgress = savingWasOff; this.changingCareer = false;
      this.toast = problem; setTimeout(() => this.toast = '', 8000);
    }
  }

  /** Puts the career in `localStorage` on the shelf. Throws when that fails, so nothing is ever overwritten without a copy. */
  async putCurrentAway(this: AppComponent): Promise<void> {
    // The career on the screen is newer than the stored one when the last save did not fit.
    const live = (this.careerStarted || !!this.freeAgent) && !this.replacingCareer && !this.openElsewhere();
    const save = live ? this.currentSaveText() : localStorage.getItem(SAVE_KEY);
    if (!holdsCareer(save)) return;
    let current = readCurrent(localStorage);
    if (!current) { current = { id: newSlotId(), name: '', playedAt: new Date().toISOString() }; writeCurrent(localStorage, current); this.careerSlotId = current.id; }
    const summary = live ? this.homeSummary() : readHomeSummary(localStorage);
    await putAway(this.careerShelf, { ...current, summary: summary.seasonYear === null ? null : summary }, save);
  }

  /** Puts a career in the place of the stored one. Only after that one is on the shelf, or is to be deleted. */
  placeCareer(this: AppComponent, info: CareerInfo, save: string): void {
    const before = localStorage.getItem(CURRENT_CAREER_KEY);
    // The backups make room, and the note goes first: a career must never stand under the name of another one.
    dropCopies(localStorage);
    writeCurrent(localStorage, info);
    try { placeCareer(localStorage, save); }
    catch (error) { if (before === null) localStorage.removeItem(CURRENT_CAREER_KEY); else localStorage.setItem(CURRENT_CAREER_KEY, before); throw error; }
    if (info.summary) writeHomeSummary(localStorage, save, info.summary);
  }

  /** Opens team selection. The stored career stays in its place until a team is picked, so you can still go back. */
  startNewCareer(this: AppComponent): Promise<void> {
    return this.changeCareer(NO_ROOM, async () => { await this.putCurrentAway(); sessionStorage.setItem(REPLACE_CAREER_KEY, stamp()); });
  }

  /** Makes room for the career that starts now. Returns false when the career there is not the one that was put away. */
  clearReplacedCareer(this: AppComponent): boolean {
    try {
      if (stamp() !== this.careerPutAway) { this.toast = 'Your other career was played in another tab. Go back and choose New career again.'; setTimeout(() => this.toast = '', 8000); return false; }
      clearCareer(localStorage);
      localStorage.removeItem(CURRENT_CAREER_KEY);
    } catch { this.toast = 'The browser save could not be cleared. Check that this site may use storage, then try again.'; setTimeout(() => this.toast = '', 5000); return false; }
    this.careerSlotId = ''; this.replacingCareer = false; this.careerResetInProgress = false;
    return true;
  }

  openCareer(this: AppComponent, id: string): Promise<void> {
    return this.changeCareer('That career could not be opened. Your careers were not changed.', async () => {
      // Another tab opened it already: the reload goes there.
      if (readCurrent(localStorage)?.id === id) return;
      const info = (await this.careerShelf.list()).find(career => career.id === id), save = await this.careerShelf.read(id);
      if (!info || !holdsCareer(save)) throw new Error('Not a career.');
      await this.putCurrentAway();
      this.placeCareer(info, save);
    });
  }

  /** Adds an imported or downloaded career and opens it. The one you were playing goes to the shelf. */
  addCareer(this: AppComponent, save: string, name = ''): Promise<void> {
    return this.changeCareer(NO_ROOM, async () => {
      await this.putCurrentAway();
      this.placeCareer({ id: newSlotId(), name, playedAt: new Date().toISOString(), summary: null }, save);
    });
  }

  async renameCareer(this: AppComponent, id: string, name: string): Promise<void> {
    const clean = name.trim().slice(0, CAREER_NAME_LENGTH), current = readCurrent(localStorage);
    try { if (current?.id === id) writeCurrent(localStorage, { ...current, name: clean }); else await this.careerShelf.rename(id, clean); }
    catch { this.toast = 'The name could not be saved.'; setTimeout(() => this.toast = '', 5000); }
  }

  /** Deletes a career. After the one in `localStorage`, the career you played before it takes its place. */
  async deleteCareer(this: AppComponent, id: string): Promise<void> {
    const problem = 'That career could not be deleted.';
    if (readCurrent(localStorage)?.id !== id) {
      try { await this.careerShelf.remove(id); } catch { this.toast = problem; setTimeout(() => this.toast = '', 5000); }
      return;
    }
    await this.changeCareer(problem, async () => {
      // Without a shelf there is only this career, and deleting it must still work.
      const others = await otherCareers(this.careerShelf, id).catch(() => null);
      // An old copy may be left from before this career was opened again.
      if (others) await this.careerShelf.remove(id);
      for (const other of others ?? []) {
        const save = await this.careerShelf.read(other.id);
        if (holdsCareer(save)) { this.placeCareer(other, save); return; }
      }
      clearCareer(localStorage);
      localStorage.removeItem(CURRENT_CAREER_KEY);
    });
  }

  async exportCareer(this: AppComponent, id: string): Promise<void> {
    if (readCurrent(localStorage)?.id === id) { this.exportCareerSave(); return; }
    this.downloadCareer(await this.careerShelf.read(id).catch(() => null));
  }

  /** The text of a career out of a backup file. Throws what is wrong with the file. */
  careerInFile(this: AppComponent, text: string): string {
    const outer = JSON.parse(text), save = JSON.stringify(outer?.format === 'f1-career-manager-save' ? outer.save : outer);
    if (!isValidCareerSaveText(save)) throw new Error('This file is not a supported Grand Prix Dynasty save.');
    return save;
  }
}
