import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'gpd-season-dock-item',
  standalone: true,
  imports: [CommonModule],
  styles: [':host { display: contents; }'],
  template: `<button type="button" class="dock-item" [class.active]="active" (click)="selected.emit()" aria-label="Season and championship" title="Season and championship">
  <span class="dock-icon-wrap"><span class="dock-icon">▦</span></span>
  <span class="dock-label">Season</span>
    <i *ngIf="count" class="dock-unread">{{ count }}</i>
</button>`
})
export class SeasonDockItemComponent {
  @Input() active = false;
  @Input() count = 0;
  @Output() selected = new EventEmitter<void>();
}
