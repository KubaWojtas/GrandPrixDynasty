import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { AppComponent } from './app/app.component';
import { localBackendOnly } from './app/local-backend';
bootstrapApplication(AppComponent, { providers: [provideHttpClient(withInterceptors([localBackendOnly]))] }).catch(err => console.error(err));
