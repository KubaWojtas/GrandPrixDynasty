import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { AppComponent } from '../app.component';
import type { BuildingKey } from '../domain/buildings';

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
/** A line drawing of each building: the outline, and the part that does the work. */
const DRAWINGS: Record<BuildingKey, [string, string]> = {
  windTunnel: [`M10 15H85L108 38H180L205 15H275V95H205L180 72H108L85 95H10Z${circle(48, 55, 28)}M48 55V27M48 55L24 69M48 55L72 69`, 'M116 48H172M116 62H172'],
  cfd: ['M50 12H100V98H50ZM117 12H167V98H117ZM184 12H234V98H184Z', 'M62 30H88M62 46H88M62 62H88M129 30H155M129 46H155M129 62H155M196 30H222M196 46H222M196 62H222'],
  factory: ['M30 98V50L85 22V50L140 22V50L195 22V98M228 98V12H254V98M30 98H254', 'M50 70H75V98M100 70H125M150 70H175'],
  suspensionRig: [`${circle(70, 56, 17)}${circle(214, 56, 17)}M52 74H88M196 74H232M70 74V100M214 74V100M20 100H264`, 'M88 52L112 36H172L196 52M120 16V36M142 10V36M164 16V36'],
  simulator: ['M22 24Q142 4 262 24V76Q142 60 22 76ZM110 102L122 80H162L174 102', 'M112 62Q142 14 172 62'],
  engineBench: ['M24 100H260M60 100V84H190V100M104 44V70M126 44V70M148 44V70M178 64H214M214 44H250V84H214Z', 'M72 84V44H92V30H160V44H178V84Z'],
  pitCrew: [`M20 100H264M50 100V34L66 12H218L234 34V100M50 34H234M80 60V92M204 60V92${circle(116, 90, 9)}${circle(170, 90, 9)}`, 'M110 84V64H176V84Z'],
};

/**
 * The facilities page: buildings and upgrades.
 * It sits on its element in the parent template (attribute selector), so the page keeps the same elements and CSS.
 */
@Component({
  selector: '[gpdFacilities]',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './facilities.component.html'
})
export class FacilitiesComponent {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  readonly drawings = DRAWINGS;
  byKey(_: number, card: { key: string }): string { return card.key; }
}
