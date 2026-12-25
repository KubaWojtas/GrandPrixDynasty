import { firstValueFrom } from 'rxjs';
import type {
  Constructor,
  HistoricalDriverVersion,
  HistoricalConstructorSeason,
  HistoricalPrincipalVersion,
  HistoricalEngineVersion } from '../app.models';
import type { AppComponent } from '../app.component';

/**
 * Historical seasons, ratings, teams, engines and principals.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class HistoricalDataFeature {
  syncHistoricalDataFromApi(this: AppComponent): void {
    this.http.get<HistoricalDriverVersion[]>(`${this.historicalApi}/drivers`).subscribe({next: rows => { this.historicalDriverVersions = this.mergeCatalog(this.historicalDriverVersions, rows, v => this.driverCatalogKey(v)); this.correctHistoricalDriverRatings(); this.correctFantasyRosterDriverRatings(); this.save(); }, error: () => { /* Standalone browser fallback: keep local catalogue. */ }});
    this.http.get<HistoricalConstructorSeason[]>(`${this.historicalApi}/constructors`).subscribe({next: rows => { this.historicalConstructorSeasons = this.mergeCatalog(this.historicalConstructorSeasons, rows, v => `${v.name}|${v.season}`); this.save(); }, error: () => { /* Standalone browser fallback: keep local catalogue. */ }});
    this.http.get<HistoricalPrincipalVersion[]>(`${this.historicalApi}/principals`).subscribe({next: rows => { this.historicalPrincipalVersions = this.mergeCatalog(this.historicalPrincipalVersions, rows, v => `${v.name}|${v.season}|${v.constructorName}`); this.save(); }, error: () => { /* Standalone browser fallback: keep local catalogue. */ }});
    this.http.get<HistoricalEngineVersion[]>(`${this.historicalApi}/engines`).subscribe({next: rows => { this.historicalEngineVersions = this.mergeCatalog(this.historicalEngineVersions, rows, v => `${v.name}|${v.season}|${v.constructorName}`); this.save(); }, error: () => { /* Standalone browser fallback: keep local catalogue. */ }});
  }
  driverCatalogKey(this: AppComponent, driver: HistoricalDriverVersion): string { return `${driver.name}|${driver.season}|${driver.constructorName}|${/custom/i.test(driver.label ?? '') ? driver.label : 'standard'}`; }
  mergeCatalog<T>(this: AppComponent, current: T[], incoming: T[], key: (item: T) => string): T[] {
    const map = new Map<string, T>();
    [...current, ...incoming].forEach(item => map.set(key(item), item));
    return [...map.values()];
  }
  /** Not called at startup: only the historical draft needs it, and it asks an outside website for 27 seasons. */
  async loadHistoricalSeasons(this: AppComponent): Promise<void> {
    if (this.historicalCatalogLoading) return;
    this.historicalCatalogLoading = true;
    this.historicalCatalogMessage = 'Downloading season-opening driver lineups from Jolpica F1. This can take around 10–20 seconds.';
    const constructors = new Map<string, HistoricalConstructorSeason>();
    const drivers = new Map<string, HistoricalDriverVersion>();
    const principals = new Map<string, HistoricalPrincipalVersion>();
    const engines = new Map<string, HistoricalEngineVersion>();
    let successfulSeasons = 0;
    try {
      // Fetch seasons in small concurrent batches instead of waiting 380 ms after every year.
      // This cuts the initial catalogue wait from ~10–20 seconds to a few seconds on normal connections.
      const years = Array.from({length: 27}, (_, index) => 2000 + index);
      const fetchSeason = async (year: number): Promise<void> => {
        try {
          const response: any = await firstValueFrom(this.http.get<any>(`https://api.jolpi.ca/ergast/f1/${year}/1/results.json?limit=100`));
          const race = response?.MRData?.RaceTable?.Races?.[0];
          const results: any[] = race?.Results ?? [];
          if (!results.length) return;
          successfulSeasons++;
          const byTeam = new Map<string, any[]>();
          for (const result of results) {
            const teamName = String(result?.Constructor?.name ?? '').trim();
            const name = `${result?.Driver?.givenName ?? ''} ${result?.Driver?.familyName ?? ''}`.trim();
            if (!teamName || !name) continue;
            if (!byTeam.has(teamName)) byTeam.set(teamName, []);
            if (!byTeam.get(teamName)!.some(row => row.name === name)) byTeam.get(teamName)!.push({name, result});
          }
          for (const [teamName, lineup] of byTeam) {
            const id = `${this.slug(teamName)}-${year}`;
            const color = this.historicalTeamColor(teamName);
            const engineSupplier = this.engineSupplierFor(teamName, year);
            const teamPrincipal = this.principalFor(teamName, year);
            const constructorRating = this.gameRating(`${teamName}-${year}-car`, 80, 98);
            constructors.set(`${teamName}|${year}`, {id, name:teamName, season:year, rating:constructorRating, reliability:this.gameRating(`${teamName}-${year}-reliability`, 78, 97), color, engineSupplier, teamPrincipal});
            const principalKey = `${teamPrincipal}|${year}|${teamName}`;
            principals.set(principalKey, {id:`principal-${this.slug(teamPrincipal)}-${year}-${this.slug(teamName)}`, name:teamPrincipal, season:year, rating:this.gameRating(`${teamPrincipal}-${year}`, 78, 98), constructorName:teamName});
            const engineName = this.engineVersionName(engineSupplier, year);
            engines.set(`${engineName}|${year}|${teamName}`, {id:`engine-${this.slug(engineName)}-${year}-${this.slug(teamName)}`, name:engineName, season:year, rating:this.gameRating(`${engineName}-${year}`, 80, 98), constructorName:teamName});
            for (const item of lineup.slice(0, 2)) {
              const driverName = item.name;
              const rating = this.historicalDriverRating(driverName, year);
              drivers.set(`${driverName}|${year}|${teamName}`, {id:`driver-${this.slug(driverName)}-${year}-${this.slug(teamName)}`, name:driverName, season:year, rating, constructorName:teamName, label:`${year} season`});
            }
          }
        } catch { /* Keep going if one season is unavailable or the API is rate-limited. */ }
      };
      for (let start = 0; start < years.length; start += 9) {
        await Promise.all(years.slice(start, start + 9).map(fetchSeason));
      }
      if (!successfulSeasons) {
        this.historicalCatalogMessage = 'Could not reach Jolpica F1. Check your internet connection and try again. Your existing catalogue has been kept.';
        return;
      }
      this.historicalConstructorSeasons = this.mergeCatalog(this.historicalConstructorSeasons, [...constructors.values()], v => `${v.name}|${v.season}`).sort((a,b)=>b.season-a.season || a.name.localeCompare(b.name));
      this.historicalDriverVersions = this.mergeCatalog(this.historicalDriverVersions, [...drivers.values()], v => this.driverCatalogKey(v)).sort((a,b)=>b.season-a.season || a.name.localeCompare(b.name)); this.correctHistoricalDriverRatings(); this.correctFantasyRosterDriverRatings();
      this.historicalPrincipalVersions = this.mergeCatalog(this.historicalPrincipalVersions, [...principals.values()], v => `${v.name}|${v.season}|${v.constructorName}`).sort((a,b)=>b.season-a.season || a.name.localeCompare(b.name));
      this.historicalEngineVersions = this.mergeCatalog(this.historicalEngineVersions, [...engines.values()], v => `${v.name}|${v.season}|${v.constructorName}`).sort((a,b)=>b.season-a.season || a.name.localeCompare(b.name));
      this.historicalCatalogLoaded = successfulSeasons >= 20;
      this.selectedHistoricalSeason = this.historicalConstructorSeasons.some(v=>v.season===this.selectedHistoricalSeason) ? this.selectedHistoricalSeason : 2022;
      this.selectedHistoricalConstructorName = this.historicalConstructorsForSelectedSeason[0]?.name ?? '';
      this.historicalCatalogMessage = `Loaded ${successfulSeasons} seasons: ${constructors.size} constructor-season profiles and ${drivers.size} driver cards. Driver/team lineups are historical; all ratings are generated game estimates. Principal and engine names use era mappings and may need review.`;
      if (this.draftStep < 2 && this.fantasyRoster.length < 2) this.generateRandomDriverOffer();
      if (this.draftStep === 2) this.generatePrincipalOptions();
      if (this.draftStep === 3) this.generateEngineOptions();
      this.save();
    } finally {
      this.historicalCatalogLoading = false;
    }
  }
  slug(this: AppComponent, value: string): string { return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }
  gameRating(this: AppComponent, seed: string, min: number, max: number): number { return min + (this.hash(seed) % (max-min+1)); }
  historicalDriverRating(this: AppComponent, name: string, season: number): number {
    // Ratings are based on broad historical driver ability, not random numbers.
    // Season adjustments reflect peak years; these remain game ratings, not official stats.
    const key = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
    const ratings: Record<string, number> = {
      michaelschumacher:98, lewishamilton:97, maxverstappen:98, fernandoalonso:94,
      sebastianvettel:95, kimiraikkonen:93, jensonbutton:92, nicorosberg:92,
      charlesleclerc:93, landonorris:92, oscarpiastri:90, georgerussell:90,
      carlossainz:90, danielricciardo:91, markwebber:90, felipemassa:89,
      rubensbarrichello:89, valtteribottas:88, sergioperez:87, pierregasly:86,
      estebanocon:86, alexanderalbon:85, alexalbon:85, nicohulkenberg:86,
      nickheidfeld:88, robertkubica:89, heikkikovalainen:85, jarnotrulli:86,
      davidcoulthard:88, ralfschumacher:88, juanpablomontoya:91, romaingrosjean:84,
      romangrosjean:84, kevinmagnussen:82, yukitsunoda:81, lancestroll:78,
      guanyuzhou:77, logansargeant:74, nicholaslatifi:72, nikitamazepin:70,
      mickschumacher:78, nyckdevries:78, jackdoohan:76, liamlawson:81,
      kimiantonelli:82, brunosenna:79, pastormaldonado:78, vitalypetrov:77,
      sebastienbuemi:79, kamuikobayashi:83, adriansutil:82, pauldiresta:81,
      jeanericvergne:82, daniilkvyat:82, brendonhartley:75, stoffelvandoorne:81,
      eddieirvine:88, mikahakkinen:95, damonhill:91, jacquesvilleneuve:90,
      oliverpanis:83, alexyoong:70, pedrodelarosa:80, anthonydavidson:77,
      christianklien:79, vitantonioliuzzi:78, scottspeed:76, sebastienbourdais:80,
      nelsonpiquetjr:78, kazukinakajima:77, takumasato:81, alexanderrossi:76,
      estebangutierrez:77, sergeysirotkin:75, pascalwehrlein:81, felipenasr:78,
      marcusericsson:77, jolyonpalmer:76, antoniogiovinazzi:78, robertdoornbos:76,
      christijanalbers:76, tiagomonteiro:78, narainkarthikeyan:72, karunchandhok:73,
      markuswinkelhock:73, giedovandergarde:74, maxchilton:73, charlespic:72,
      maqinghua:70, andrelotterer:78, willstevens:73, rioharyanto:73
    };    // Normalize keys once so accents and spaces don't affect the lookup.
    const normalizedRatings = new Map<string, number>();
    for (const [driver, rating] of Object.entries(ratings)) {
      const normalized = driver.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
      normalizedRatings.set(normalized, rating);
    }
    const base = normalizedRatings.get(key) ?? (78 + (this.hash(`${key}-baseline`) % 9));
    const peakYears: Record<string, [number, number]> = {
      lewishamilton: [2014, 2020], maxverstappen: [2021, 2024], michaelschumacher: [2001, 2004],
      fernandoalonso: [2005, 2006], sebastianvettel: [2010, 2013], kimiraikkonen: [2003, 2007],
      jensonbutton: [2009, 2011], nicorosberg: [2014, 2016], charlesleclerc: [2022, 2024],
      landonorris: [2024, 2026], oscarpiastri: [2024, 2026], danielricciardo: [2014, 2018],
      juanpablomontoya: [2002, 2003], mikahakkinen: [2000, 2000], markwebber: [2009, 2013]
    };
    const peak = peakYears[key];
    if (peak && season >= peak[0] && season <= peak[1]) return Math.min(99, base + (base >= 95 ? 1 : 2));
    if (peak && Math.abs(season - (peak[0] + peak[1]) / 2) >= 5) return Math.max(70, base - 2);
    return Math.max(70, Math.min(99, base));
  }

  correctHistoricalDriverRatings(this: AppComponent): void {
    this.historicalDriverVersions = this.historicalDriverVersions.map(driver =>
      /custom/i.test(driver.label ?? '') ? driver : {...driver, rating: this.historicalDriverRating(driver.name, driver.season)}
    );
  }

  correctFantasyRosterDriverRatings(this: AppComponent): void {
    this.fantasyRoster = this.fantasyRoster.map(asset => {
      if (!asset.type.startsWith('DRIVER') || !asset.season || /custom/i.test(asset.detail ?? '')) return asset;
      const rating = this.historicalDriverRating(asset.name, asset.season);
      return {...asset, rating, detail: `${asset.constructorName ?? 'Historical team'} · ${asset.season} version · Rating ${rating}`};
    });
  }

  startDraftSpin(this: AppComponent): void {
    this.draftSpinActive = true;
    setTimeout(() => this.draftSpinActive = false, 950);
  }

  historicalTeamColor(this: AppComponent, team: string): string {
    const value = team.toLowerCase();
    if (value.includes('ferrari')) return '#e8002d'; if (value.includes('mercedes')) return '#27f4d2'; if (value.includes('mclaren')) return '#ff8700';
    if (value.includes('red bull')) return '#3671c6'; if (value.includes('williams')) return '#64c4ff'; if (value.includes('renault') || value.includes('alpine')) return '#ff87bc';
    if (value.includes('aston') || value.includes('jordan')) return '#00665e'; if (value.includes('sauber') || value.includes('alfa')) return '#900000';
    if (value.includes('haas')) return '#b6babd'; if (value.includes('toyota')) return '#cc0000'; if (value.includes('honda')) return '#ffffff';
    return '#7b8794';
  }
  engineSupplierFor(this: AppComponent, team: string, year: number): string {
    const t = team.toLowerCase();
    if (t.includes('ferrari')) return 'Ferrari';
    if (t.includes('mercedes')) return 'Mercedes';
    if (t.includes('mclaren')) return year >= 2021 ? 'Mercedes' : year >= 2018 && year <= 2020 ? 'Renault' : year >= 2015 && year <= 2017 ? 'Honda' : 'Mercedes';
    if (t.includes('red bull')) return year >= 2026 ? 'Red Bull Ford Powertrains' : year >= 2019 ? 'Honda / RBPT' : year >= 2007 ? 'Renault' : year === 2006 ? 'Ferrari' : 'Cosworth';
    if (t.includes('williams')) return year >= 2014 ? 'Mercedes' : year >= 2012 ? 'Renault' : year >= 2007 && year <= 2009 ? 'Toyota' : year >= 2000 && year <= 2005 ? 'BMW' : 'Cosworth';
    if (t.includes('renault') || t.includes('alpine')) return 'Renault';
    if (t.includes('aston martin') || t.includes('force india') || t.includes('racing point')) return 'Mercedes';
    if (t.includes('haas')) return 'Ferrari';
    if (t.includes('sauber') || t.includes('alfa romeo')) return year >= 2006 && year <= 2009 ? 'BMW' : year <= 2005 ? 'Petronas / Ferrari' : 'Ferrari';
    if (t.includes('bmw')) return 'BMW';
    if (t.includes('toyota')) return 'Toyota';
    if (t.includes('honda') || t.includes('super aguri')) return 'Honda';
    if (t.includes('toro rosso') || t.includes('alphatauri') || t.includes('racing bulls')) return year >= 2018 ? 'Honda / RBPT' : year >= 2014 ? 'Renault' : 'Ferrari';
    if (t.includes('jaguar')) return 'Ford Cosworth';
    if (t.includes('benetton')) return 'Renault';
    if (t.includes('prost')) return year <= 2000 ? 'Peugeot' : 'Ferrari';
    if (t.includes('arrows')) return year <= 2000 ? 'Supertec' : year <= 2002 ? 'Cosworth' : 'Cosworth';
    if (t.includes('midland')) return 'Toyota';
    if (t.includes('spyker')) return 'Ferrari';
    if (t.includes('super aguri')) return 'Honda';
    if (t.includes('hrt')) return 'Cosworth';
    if (t.includes('minardi')) return 'Cosworth';
    if (t.includes('jordan')) return year >= 2005 ? 'Toyota' : 'Honda / Mugen';
    if (t.includes('lotus')) return year >= 2012 && year <= 2015 ? 'Renault' : year >= 2010 && year <= 2011 ? 'Cosworth' : 'Renault';
    if (t.includes('virgin') || t.includes('marussia') || t.includes('manor') || t.includes('hrt') || t.includes('caterham')) return year >= 2014 && t.includes('marussia') ? 'Ferrari' : year >= 2011 && t.includes('caterham') ? 'Renault' : 'Cosworth';
    if (t.includes('cadillac')) return 'Ferrari'; if (t.includes('audi')) return 'Audi';
    return 'Cosworth';
  }
  engineVersionName(this: AppComponent, supplier: string, year: number): string {
    if (year >= 2014) return `${supplier} Power Unit`;
    if (year >= 2006) return `${supplier} V8`;
    return `${supplier} V10`;
  }
  principalFor(this: AppComponent, team: string, year: number): string {
    const t = team.toLowerCase();
    if (t.includes('ferrari')) return year <= 2007 ? 'Jean Todt' : year <= 2014 ? 'Stefano Domenicali' : year <= 2018 ? 'Maurizio Arrivabene' : year <= 2022 ? 'Mattia Binotto' : 'Fred Vasseur';
    if (t.includes('mclaren')) return year <= 2008 ? 'Ron Dennis' : year <= 2013 ? 'Martin Whitmarsh' : year <= 2018 ? 'Eric Boullier' : year <= 2022 ? 'Andreas Seidl' : 'Andrea Stella';
    if (t.includes('mercedes')) return year <= 2013 ? 'Ross Brawn' : 'Toto Wolff';
    if (t.includes('red bull')) return year >= 2026 ? 'Laurent Mekies' : 'Christian Horner';
    if (t.includes('williams')) return year <= 2012 ? 'Frank Williams' : year <= 2020 ? 'Claire Williams' : year <= 2022 ? 'Jost Capito' : 'James Vowles';
    if (t.includes('renault') || t.includes('alpine')) return year <= 2009 ? 'Flavio Briatore' : year <= 2011 ? 'Eric Boullier' : year <= 2020 ? 'Cyril Abiteboul' : year <= 2022 ? 'Otmar Szafnauer' : 'Flavio Briatore';
    if (t.includes('haas')) return year <= 2023 ? 'Guenther Steiner' : 'Ayao Komatsu';
    if (t.includes('toro rosso') || t.includes('alphatauri') || t.includes('racing bulls')) return year <= 2023 ? 'Franz Tost' : year <= 2024 ? 'Laurent Mekies' : 'Alan Permane';
    if (t.includes('sauber') || t.includes('alfa romeo') || t.includes('audi')) return year <= 2005 ? 'Peter Sauber' : year <= 2009 && t.includes('bmw') ? 'Mario Theissen' : year <= 2017 ? 'Monisha Kaltenborn' : year <= 2022 ? 'Frederic Vasseur' : year <= 2024 ? 'Alessandro Alunni Bravi' : 'Jonathan Wheatley';
    if (t.includes('aston martin') || t.includes('force india') || t.includes('racing point')) return year <= 2018 ? 'Vijay Mallya' : year <= 2022 ? 'Otmar Szafnauer' : 'Mike Krack';
    if (t.includes('toyota')) return year <= 2006 ? 'Tsutomu Tomita' : 'Tadashi Yamashina';
    if (t.includes('jordan')) return 'Eddie Jordan';
    if (t.includes('jaguar')) return year <= 2001 ? 'Bobby Rahal' : year <= 2003 ? 'Niki Lauda' : 'Tony Purnell';
    if (t.includes('minardi')) return 'Paul Stoddart';
    if (t.includes('bar') || t.includes('honda')) return year <= 2004 ? 'Craig Pollock' : year <= 2008 ? 'Nick Fry' : 'Ross Brawn';
    if (t.includes('lotus')) return year <= 2011 ? 'Tony Fernandes' : 'Eric Boullier';
    if (t.includes('virgin') || t.includes('marussia') || t.includes('manor')) return 'John Booth';
    if (t.includes('caterham')) return year <= 2012 ? 'Tony Fernandes' : 'Cyril Abiteboul';
    if (t.includes('prost')) return 'Alain Prost';
    if (t.includes('arrows')) return 'Tom Walkinshaw';
    if (t.includes('benetton')) return 'Flavio Briatore';
    if (t.includes('midland') || t.includes('spyker')) return 'Colin Kolles';
    if (t.includes('super aguri')) return 'Aguri Suzuki';
    if (t.includes('hrt')) return 'Colin Kolles';
    if (t.includes('bmw')) return 'Mario Theissen';
    return `${team} Team Principal`;
  }
  team(this: AppComponent, name: string, color: string, rating: number, reliability: number, d1: {name:string;rating:number}, d2: {name:string;rating:number}): Constructor {
    return {name, short:name, color, rating, reliability, drivers:[{...d1,team:name},{...d2,team:name}]};
  }
  changeHistoricalSeason(this: AppComponent, year: number): void {
    this.selectedHistoricalSeason = Number(year);
    this.selectedHistoricalConstructorName = this.historicalConstructorsForSelectedSeason[0]?.name ?? '';
  }
  isHistoricalDriverAlreadyPicked(this: AppComponent, driver: HistoricalDriverVersion): boolean {
    return this.fantasyRoster.some(asset => asset.type.startsWith('DRIVER') && asset.name === driver.name && asset.season === driver.season && asset.constructorName === driver.constructorName);
  }

  get historicalConstructorsForSelectedSeason(): HistoricalConstructorSeason[] {
    const self = this as unknown as AppComponent;
    return self.historicalConstructorSeasons.filter(team => team.season === self.selectedHistoricalSeason).sort((a,b) => a.name.localeCompare(b.name));
  }
  get historicalDriversForSelectedConstructor(): HistoricalDriverVersion[] {
    const self = this as unknown as AppComponent;
    return self.historicalDriverVersions.filter(driver => driver.season === self.selectedHistoricalSeason && driver.constructorName === self.selectedHistoricalConstructorName).sort((a,b) => b.rating-a.rating || a.name.localeCompare(b.name));
  }
  get historicalPrincipalOptions(): HistoricalPrincipalVersion[] {
    const self = this as unknown as AppComponent;
    return self.historicalPrincipalVersions.filter(item => item.season === self.selectedPrincipalSeason).sort((a,b) => b.rating-a.rating || a.name.localeCompare(b.name));
  }
  get historicalEngineOptions(): HistoricalEngineVersion[] {
    const self = this as unknown as AppComponent;
    return self.historicalEngineVersions.filter(item => item.season === self.selectedEngineSeason).sort((a,b) => b.rating-a.rating || a.name.localeCompare(b.name));
  }
  get historicalDriversForOffer(): HistoricalDriverVersion[] {
    const self = this as unknown as AppComponent;
    if (!self.currentDriverOffer) return [];
    const picked = new Set(self.fantasyRoster.filter(asset => asset.type.startsWith('DRIVER')).map(asset => `${asset.name}|${asset.season}|${asset.constructorName}`));
    return self.historicalDriverVersions
      .filter(driver => driver.season === self.currentDriverOffer!.season && driver.constructorName === self.currentDriverOffer!.name && !picked.has(`${driver.name}|${driver.season}|${driver.constructorName}`))
      .sort((a,b) => b.rating-a.rating || a.name.localeCompare(b.name))
      .slice(0, 2);
  }
}
