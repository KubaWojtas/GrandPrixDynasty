// The pages of the main template, in the order they appear in it. Each sits on its own element there.
// Pages inside another page (such as the money pages inside the headquarters panels) are imported by that page.
import { SettingsDialogComponent } from './settings-dialog.component';
import { AccountDialogComponent } from './account-dialog.component';
import { HomeScreenComponent } from './home-screen.component';
import { DraftSeasonComponent } from './draft-season.component';
import { ManagerMakerComponent } from './manager-maker.component';
import { CareerStartComponent } from './career-start.component';
import { TeamMakerComponent } from './team-maker.component';
import { DockComponent } from './dock.component';
import { DockFlyoutComponent } from './dock-flyout.component';
import { PageHeaderComponent } from './page-header.component';
import { TeamTabsComponent } from './team-tabs.component';
import { CarTabsComponent } from './car-tabs.component';
import { BusinessTabsComponent } from './business-tabs.component';
import { SeasonTabsComponent } from './season-tabs.component';
import { RaceFlowComponent } from './race-flow.component';
import { TeamOverviewComponent } from './team-overview.component';
import { ContractsComponent } from './contracts.component';
import { HomeComponent } from './home.component';
import { DriversPageComponent } from './drivers-page.component';
import { StaffPageComponent } from './staff-page.component';
import { FacilitiesComponent } from './facilities.component';
import { BoardPageComponent } from './board-page.component';
import { ManagerPageComponent } from './manager-page.component';
import { HqPanelsComponent } from './hq-panels.component';
import { MarketPageComponent } from './market-page.component';
import { RaceHeroComponent } from './race-hero.component';
import { LiveRaceComponent } from './live-race.component';
import { QualifyingSessionComponent } from './qualifying-session.component';
import { FinalGridComponent } from './final-grid.component';
import { StrategyScreenComponent } from './strategy-screen.component';
import { RaceArchiveComponent } from './race-archive.component';
import { RaceWeekComponent } from './race-week.component';
import { StandingsPageComponent } from './standings-page.component';
import { CalendarPageComponent } from './calendar-page.component';
import { InboxPageComponent } from './inbox-page.component';
import { RaceSummaryComponent } from './race-summary.component';
import { SeasonSummaryComponent } from './season-summary.component';
import { AwardsEveningComponent } from './awards-evening.component';
import { HomeRaceComponent } from './home-race.component';
import { FansPageComponent } from './fans-page.component';
import { FacilityTalkComponent } from './facility-talk.component';
import { PartChoiceComponent } from './part-choice.component';
import { NegotiationComponent } from './negotiation.component';
import { CommandPaletteComponent } from './command-palette.component';
import { DriverProfileComponent } from './driver-profile.component';
import { FreeAgentComponent } from './free-agent.component';
import { LeaguePageComponent } from './league-page.component';

/** Every page component the main template uses directly. */
export const APP_PAGES = [
  SettingsDialogComponent,
  AccountDialogComponent,
  HomeScreenComponent,
  DraftSeasonComponent,
  ManagerMakerComponent,
  CareerStartComponent,
  TeamMakerComponent,
  DockComponent,
  DockFlyoutComponent,
  PageHeaderComponent,
  TeamTabsComponent,
  CarTabsComponent,
  BusinessTabsComponent,
  SeasonTabsComponent,
  RaceFlowComponent,
  TeamOverviewComponent,
  ContractsComponent,
  HomeComponent,
  DriversPageComponent,
  StaffPageComponent,
  FacilitiesComponent,
  BoardPageComponent,
  ManagerPageComponent,
  HqPanelsComponent,
  MarketPageComponent,
  RaceHeroComponent,
  LiveRaceComponent,
  QualifyingSessionComponent,
  FinalGridComponent,
  StrategyScreenComponent,
  RaceArchiveComponent,
  RaceWeekComponent,
  StandingsPageComponent,
  CalendarPageComponent,
  InboxPageComponent,
  RaceSummaryComponent,
  SeasonSummaryComponent,
  AwardsEveningComponent,
  HomeRaceComponent,
  FansPageComponent,
  FacilityTalkComponent,
  PartChoiceComponent,
  NegotiationComponent,
  CommandPaletteComponent,
  DriverProfileComponent,
  LeaguePageComponent,
  FreeAgentComponent,
] as const;
