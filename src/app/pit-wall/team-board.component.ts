import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';
import { chemistry, chemistryLinks, REAL_TEAM_CHEMISTRY, signed, teamRating, type ChemistryLink } from '../domain/draft-chemistry';
import type { DraftCard, DraftCatalogue, DraftPicks, DraftRole } from '../domain/draft-picks';
import { DRAFT_TEAM_COLOR } from '../domain/draft-season';
import { TopCarComponent } from './top-car.component';

type Slot = { role: DraftRole; label: string; card?: DraftCard; maybe: boolean };
/** A link as it is drawn: `tag` is where its points stand. One that is not `sure` comes with the marked card. */
type Line = ChemistryLink & { key: string; sure: boolean; x1: string; y1: string; x2: string; y2: string; tag: { left: string; top: string } };

const LABELS: Record<DraftRole, string> = { driver1: 'Driver 1', driver2: 'Driver 2', reserve: 'Reserve', engine: 'Engine', principal: 'Principal' };
/** The middle of every slot, in percent of the board. The stylesheet puts the slots there. */
const PLACES = { driver1: [21.5, 11], driver2: [78.5, 11], engine: [21.5, 89], principal: [78.5, 89] } as const;

/** A drafted team around its car, with a line between people who belong together. */
@Component({
  selector: 'gpd-team-board',
  standalone: true,
  imports: [CommonModule, TopCarComponent],
  template: `
    <section class="draft-team" [class.leaving]="leaving" aria-labelledby="draft-team">
      <header><h2 id="draft-team">Your team</h2><p [class.up]="total > 0" [class.down]="total < 0"><b>{{ signed(total) }}</b>chemistry</p><p><b>{{ rating ?? '–' }}</b>team rating</p></header>
      <div class="draft-board">
        <svg aria-hidden="true">
          <line *ngFor="let line of lines; trackBy: byKey" [class.sure]="line.sure" [class.down]="line.points < 0" [attr.x1]="line.x1" [attr.y1]="line.y1" [attr.x2]="line.x2" [attr.y2]="line.y2" [attr.pathLength]="line.sure && line.points > 0 ? 1 : null" />
          <svg x="50%" y="50%" overflow="visible"><g class="draft-board-car"><g gpdTopCar [color]="color" transform="scale(1.3)"></g></g></svg>
        </svg>
        <ng-container *ngFor="let slot of slots"><ng-container *ngIf="slot.role !== 'reserve'" [ngTemplateOutlet]="place" [ngTemplateOutletContext]="{ $implicit: slot }"></ng-container></ng-container>
        <span class="draft-tag" aria-hidden="true" *ngFor="let line of lines; trackBy: byKey" [class.sure]="line.sure" [class.down]="line.points < 0" [style.left]="line.tag.left" [style.top]="line.tag.top">{{ signed(line.points) }}</span>
      </div>
      <ng-container *ngFor="let slot of slots"><ng-container *ngIf="slot.role === 'reserve'" [ngTemplateOutlet]="place" [ngTemplateOutletContext]="{ $implicit: slot }"></ng-container></ng-container>
      <ul><li *ngFor="let link of links" [class.down]="link.points < 0"><span>{{ link.text }}</span><b>{{ signed(link.points) }}</b></li></ul>
      <p class="draft-team-note">{{ links.length ? '' : 'No links yet. People who really worked together make your team stronger. ' }}Every real team has {{ signed(real) }}.</p>
    </section>
    <ng-template #place let-slot><div [class]="'draft-slot ' + slot.role" [class.full]="slot.card" [class.maybe]="slot.maybe" [attr.data-slot]="slot.role" [style.--team]="slot.card?.color"><span><i *ngIf="slot.card"></i>{{ slot.label }}<em *ngIf="slot.maybe">, if you pick this card</em></span><ng-container *ngIf="slot.card as card; else open"><b>{{ card.name }}</b><small>{{ card.team }} {{ card.season }}</small></ng-container><ng-template #open><small>Still to pick</small></ng-template></div></ng-template>
  `
})
export class TeamBoardComponent implements OnChanges {
  @Input({ required: true }) catalogue!: DraftCatalogue;
  @Input({ required: true }) picks!: DraftPicks;
  /** The marked card and the role it is for, while the player still chooses. */
  @Input() maybe: DraftCard | null = null;
  @Input() role: DraftRole | null = null;
  /** The lights are out: the car drives off. */
  @Input() leaving = false;
  readonly color = DRAFT_TEAM_COLOR;
  readonly signed = signed;
  readonly real = REAL_TEAM_CHEMISTRY;
  slots: Slot[] = [];
  links: ChemistryLink[] = [];
  lines: Line[] = [];
  total = 0;
  rating: number | null = null;

  ngOnChanges(): void {
    const { catalogue, picks, role, maybe } = this, all: DraftPicks = role && maybe ? { ...picks, [role]: maybe } : picks;
    this.slots = (Object.keys(LABELS) as DraftRole[]).map(slot => ({ role: slot, label: LABELS[slot], card: all[slot], maybe: !!maybe && slot === role }));
    this.links = chemistryLinks(catalogue, picks);
    this.total = chemistry(catalogue, picks);
    this.rating = teamRating(catalogue, picks);
    this.lines = chemistryLinks(catalogue, all).map(link => {
      const [x1, y1] = PLACES[link.from], [x2, y2] = PLACES[link.to], sure = this.links.some(other => other.from === link.from && other.to === link.to && other.points === link.points);
      // Two lines that cross would have their points in the same place, so those stand closer to the driver.
      const along = x1 !== x2 && y1 !== y2 ? 0.27 : 0.5, at = (from: number, to: number): string => `${from + (to - from) * along}%`;
      return { ...link, sure, key: `${link.from}|${link.to}|${link.points}|${sure}`, x1: `${x1}%`, y1: `${y1}%`, x2: `${x2}%`, y2: `${y2}%`, tag: { left: at(x1, x2), top: at(y1, y2) } };
    });
  }
  byKey(_: number, { key }: Line): string { return key; }
}
