import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { StartComponent } from './app/start/start.component';
import { localBackendOnly } from './app/local-backend';
bootstrapApplication(StartComponent, { providers: [provideHttpClient(withInterceptors([localBackendOnly]))] }).catch(err => console.error(err));
