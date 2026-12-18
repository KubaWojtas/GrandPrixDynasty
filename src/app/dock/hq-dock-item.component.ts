import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'gpd-hq-dock-item',
  standalone: true,
  imports: [CommonModule],
  styles: [':host { display: contents; }'],
  template: `<button type="button" class="dock-item" [class.active]="active" (click)="selected.emit()" aria-label="Headquarters" title="Headquarters">
  <span class="dock-icon-wrap"><span class="dock-icon">⌂</span></span>
  <span class="dock-label">Home</span>
</button>`
})
export class HqDockItemComponent {
  @Input() active = false;
  @Output() selected = new EventEmitter<void>();
}
