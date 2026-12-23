import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { SnackbarService } from '../../services/snackbar.service';

import { PasswordResetComponent } from './password-reset.component';

describe('PasswordResetComponent', () => {
  let component: PasswordResetComponent;
  let fixture: ComponentFixture<PasswordResetComponent>;
  let auth: AuthService;
  const params = new BehaviorSubject(convertToParamMap({}));

  beforeEach(async () => {
    params.next(convertToParamMap({}));
    await TestBed.configureTestingModule({
      imports: [PasswordResetComponent],
      providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { queryParamMap: params } }],
    })
    .compileComponents();

    auth = TestBed.inject(AuthService);
    fixture = TestBed.createComponent(PasswordResetComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should request a link for a valid email and show the answer', () => {
    const forgot = spyOn(auth, 'forgotPassword').and.returnValue(of({ message: 'Link sent' }));
    component.emailForm.setValue({ email: 'nope' });
    component.sendLink();
    expect(forgot).not.toHaveBeenCalled();

    component.emailForm.setValue({ email: 'a@example.com' });
    component.sendLink();
    expect(forgot).toHaveBeenCalledOnceWith('a@example.com');
    expect(fixture.nativeElement.textContent).toContain('Link sent');
  });

  it('should set a matching new password with the token from the link', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    const message = spyOn(TestBed.inject(SnackbarService), 'showMessage');
    const reset = spyOn(auth, 'resetPassword').and.returnValue(throwError(() => ({ error: { message: 'Expired' } })));
    params.next(convertToParamMap({ token: 'abc' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#newPassword')).toBeTruthy();

    component.passwordForm.setValue({ newPassword: 'changed1', confirmPassword: 'changed2' });
    component.resetPassword();
    expect(reset).not.toHaveBeenCalled();

    component.passwordForm.setValue({ newPassword: 'changed1', confirmPassword: 'changed1' });
    component.resetPassword();
    expect(reset).toHaveBeenCalledOnceWith('abc', 'changed1');
    expect(message).toHaveBeenCalledWith('Expired');
    expect(navigate).not.toHaveBeenCalled();

    reset.and.returnValue(of({ message: 'Password changed' }));
    component.resetPassword();
    expect(navigate).toHaveBeenCalledOnceWith(['/login']);
  });
});
