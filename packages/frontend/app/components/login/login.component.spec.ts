import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { SessionService } from '../../services/session.service';
import { SnackbarService } from '../../services/snackbar.service';

import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  for (const [isAdmin, page] of [[true, '/admin'], [false, '/profile']] as const) {
    it(`should start a session and open ${page} when isAdmin is ${isAdmin}`, () => {
      const navigate = spyOn(TestBed.inject(Router), 'navigate');
      spyOn(TestBed.inject(AuthService), 'login').and.returnValue(of({ token: 'abc', message: '', user: { isAdmin } }));
      component.loginForm.setValue({ email: 'a@example.com', password: 'secret' });
      component.login();
      const session = TestBed.inject(SessionService);
      expect([session.getToken(), session.isAdmin()]).toEqual(['abc', isAdmin]);
      expect(navigate).toHaveBeenCalledOnceWith([page]);
    });
  }

  it('should show why a login failed and start no session', () => {
    const message = spyOn(TestBed.inject(SnackbarService), 'showMessage');
    spyOn(console, 'error');
    const login = spyOn(TestBed.inject(AuthService), 'login').and.returnValue(
      throwError(() => ({ error: { message: 'Too many requests' } }))
    );
    component.loginForm.setValue({ email: 'not-an-email', password: 'secret' });
    component.login();
    expect(login).not.toHaveBeenCalled();

    component.loginForm.setValue({ email: 'a@example.com', password: 'secret' });
    component.login();
    expect(message).toHaveBeenCalledOnceWith('Too many requests');
    expect(TestBed.inject(SessionService).isAuthenticated()).toBeFalse();
  });
});
