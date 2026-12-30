import * as saveLoad from '../domain/save-load';
import type { AppComponent } from '../app.component';

/**
 * Cloud account and cloud save slots.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class CloudSaveFeature {
  restoreCloudSession(this: AppComponent): void {
    try {
      this.cloudToken = sessionStorage.getItem('f1cm-access-token') || '';
      const account = sessionStorage.getItem('f1cm-account');
      this.cloudAccount = account ? JSON.parse(account) : null;
      if (this.cloudToken) queueMicrotask(() => this.refreshCloudSaves());
    } catch { this.cloudToken = ''; this.cloudAccount = null; }
  }
  cloudHeaders(this: AppComponent) { return { Authorization: `Bearer ${this.cloudToken}` }; }
  authenticateCloud(this: AppComponent): void {
    if (this.cloudBusy) return;
    if (!this.cloudEmail.trim() || !this.cloudPassword) { this.cloudMessage = 'Enter your email and password.'; return; }
    if (this.cloudAuthMode === 'register' && this.cloudDisplayName.trim().length < 2) { this.cloudMessage = 'Display name must contain at least 2 characters.'; return; }
    this.cloudBusy = true; this.cloudMessage = '';
    const endpoint = this.cloudAuthMode === 'register' ? 'register' : 'login';
    const body = this.cloudAuthMode === 'register'
      ? { email: this.cloudEmail.trim(), password: this.cloudPassword, displayName: this.cloudDisplayName.trim() }
      : { email: this.cloudEmail.trim(), password: this.cloudPassword };
    this.http.post<any>(`${this.cloudApi}/auth/${endpoint}`, body).subscribe({
      next: result => {
        this.cloudToken = String(result?.accessToken || ''); this.cloudAccount = result?.account || null;
        this.cloudPassword = '';
        if (!this.cloudToken || !this.cloudAccount) { this.cloudMessage = 'The server returned an incomplete sign-in response.'; this.cloudBusy = false; return; }
        try { sessionStorage.setItem('f1cm-access-token', this.cloudToken); sessionStorage.setItem('f1cm-account', JSON.stringify(this.cloudAccount)); } catch { this.cloudMessage = 'Browser session storage is unavailable. Keep this tab open while signed in.'; }
        this.cloudMessage = 'Signed in. Your local career remains unchanged until you explicitly upload or load a cloud save.';
        this.cloudBusy = false; this.refreshCloudSaves();
      },
      error: error => { this.cloudMessage = error?.error?.detail || error?.error?.message || `Sign-in failed (${error?.status || 'network error'}). Check that the backend is running.`; this.cloudBusy = false; }
    });
  }
  signOutCloud(this: AppComponent): void {
    this.cloudToken = ''; this.cloudAccount = null; this.cloudSaves = []; this.cloudSelectedSaveId = ''; this.cloudRevision = 0;
    try { sessionStorage.removeItem('f1cm-access-token'); sessionStorage.removeItem('f1cm-account'); } catch { /* Session storage can be unavailable. */ }
    this.cloudMessage = 'Signed out. Your local career save is unchanged.';
  }
  onCloudSaveSelectionChanged(this: AppComponent, id: string): void {
    this.cloudSelectedSaveId = id || '';
    const selected = this.cloudSaves.find(item => item.id === this.cloudSelectedSaveId);
    this.cloudSaveName = selected?.name || ''; this.cloudRevision = selected?.revision || 0;
  }
  refreshCloudSaves(this: AppComponent): void {
    if (!this.cloudToken || this.cloudBusy) return;
    this.cloudBusy = true;
    this.http.get<any[]>(`${this.cloudApi}/career-saves`, { headers: this.cloudHeaders() }).subscribe({
      next: rows => { this.cloudSaves = Array.isArray(rows) ? rows : []; if (this.cloudSelectedSaveId && !this.cloudSaves.some(item => item.id === this.cloudSelectedSaveId)) this.cloudSelectedSaveId = ''; const selected = this.cloudSaves.find(item => item.id === this.cloudSelectedSaveId); if (selected) { this.cloudSaveName = selected.name; this.cloudRevision = selected.revision; } this.cloudBusy = false; },
      error: error => { this.handleCloudError(error, 'Could not load cloud saves.'); this.cloudBusy = false; }
    });
  }
  saveCareerToCloud(this: AppComponent): void {
    if (!this.cloudToken || this.cloudBusy) return;
    if (!this.careerStarted && !this.freeAgent) { this.cloudMessage = 'Start or restore a career before uploading a career snapshot.'; return; }
    let raw = '';
    try { this.save(); raw = this.currentSaveText() || ''; } catch { this.cloudMessage = 'Could not read a valid local career save.'; return; }
    if (!raw || !saveLoad.isValidCareerSaveText(raw)) { this.cloudMessage = 'There is no valid local career to upload yet. Start or restore a career first.'; return; }
    let payload: any; try { payload = JSON.parse(raw); } catch { this.cloudMessage = 'The local career snapshot is invalid JSON.'; return; }
    const selected = this.cloudSaves.find(item => item.id === this.cloudSelectedSaveId);
    const name = (this.cloudSaveName || selected?.name || this.teamName || 'My F1 career').trim();
    if (!name || name.length > 80) { this.cloudMessage = 'Save name must contain 1–80 characters.'; return; }
    this.cloudBusy = true; this.cloudMessage = '';
    if (selected) {
      this.http.put<any>(`${this.cloudApi}/career-saves/${selected.id}`, { name, payload, expectedRevision: selected.revision }, { headers: this.cloudHeaders() }).subscribe({
        next: result => { this.cloudRevision = result.revision; this.cloudSaveName = result.name; this.cloudMessage = `Cloud save updated · revision ${result.revision}.`; this.cloudBusy = false; this.refreshCloudSaves(); },
        error: error => { this.handleCloudError(error, 'Could not update cloud save.'); this.cloudBusy = false; }
      });
    } else {
      this.http.post<any>(`${this.cloudApi}/career-saves`, { name, payload }, { headers: this.cloudHeaders() }).subscribe({
        next: result => { this.cloudSelectedSaveId = result.id; this.cloudRevision = result.revision; this.cloudSaveName = result.name; this.cloudMessage = `Cloud copy created · revision ${result.revision}. Your local save remains in place.`; this.cloudBusy = false; this.refreshCloudSaves(); },
        error: error => { this.handleCloudError(error, 'Could not create cloud save.'); this.cloudBusy = false; }
      });
    }
  }
  loadSelectedCloudSave(this: AppComponent): void {
    if (!this.cloudToken || !this.cloudSelectedSaveId || this.cloudBusy) return;
    this.cloudBusy = true; this.cloudMessage = '';
    this.http.get<any>(`${this.cloudApi}/career-saves/${this.cloudSelectedSaveId}`, { headers: this.cloudHeaders() }).subscribe({
      next: result => {
        try {
          const payload = JSON.stringify(result?.payload);
          if (!saveLoad.isValidCareerSaveText(payload)) throw new Error('The selected cloud career has an unsupported or invalid save format.');
          saveLoad.replaceSave(localStorage, payload, 'The loaded career could not be verified in browser storage.');
          this.cloudRevision = result.revision; this.cloudSaveName = result.name; this.cloudMessage = 'Cloud career loaded. Reloading the game…'; window.location.reload();
        } catch (error:any) { this.cloudMessage = error?.message || 'Could not load cloud career.'; this.cloudBusy = false; }
      }, error: error => { this.handleCloudError(error, 'Could not load selected cloud career.'); this.cloudBusy = false; }
    });
  }
  deleteSelectedCloudSave(this: AppComponent): void {
    if (!this.cloudToken || !this.cloudSelectedSaveId || this.cloudBusy) return;
    const selected = this.cloudSaves.find(item => item.id === this.cloudSelectedSaveId);
    if (!selected || !window.confirm(`Delete cloud save “${selected.name}”? This cannot be undone. Your browser save will not be deleted.`)) return;
    this.cloudBusy = true;
    this.http.delete<void>(`${this.cloudApi}/career-saves/${selected.id}`, { headers: this.cloudHeaders() }).subscribe({
      next: () => { this.cloudSelectedSaveId = ''; this.cloudSaveName = ''; this.cloudMessage = 'Cloud save deleted. Browser save was not changed.'; this.cloudBusy = false; this.refreshCloudSaves(); },
      error: error => { this.handleCloudError(error, 'Could not delete cloud save.'); this.cloudBusy = false; }
    });
  }
  handleCloudError(this: AppComponent, error: any, fallback: string): void {
    if (error?.status === 401) { this.signOutCloud(); this.cloudMessage = 'Your sign-in expired. Please sign in again.'; return; }
    this.cloudMessage = error?.error?.detail || error?.error?.message || `${fallback} (${error?.status || 'network error'}).`;
  }
}
