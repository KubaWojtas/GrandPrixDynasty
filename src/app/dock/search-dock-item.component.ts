import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'gpd-search-dock-item',
  standalone: true,
  imports: [CommonModule],
  styles: [':host { display: contents; }'],
  template: `<button type="button" class="dock-item dock-search-item" (click)="selected.emit()" aria-label="Search screens and actions (Ctrl+K)" title="Search screens and actions (Ctrl+K)">
  <span class="dock-icon-wrap"><span class="dock-icon">⌕</span></span>
  <span class="dock-label">Search</span>
</button>`
})
export class SearchDockItemComponent {
  @Input() active = false;
  @Output() selected = new EventEmitter<void>();
}
