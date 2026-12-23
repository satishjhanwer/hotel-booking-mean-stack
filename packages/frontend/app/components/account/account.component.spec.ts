import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { UserService } from '../../services/user.service';

import { AccountComponent } from './account.component';

describe('AccountComponent', () => {
  let component: AccountComponent;
  let fixture: ComponentFixture<AccountComponent>;
  let userService: jasmine.SpyObj<UserService>;

  beforeEach(async () => {
    userService = jasmine.createSpyObj('UserService', ['getProfile', 'updateProfile', 'changePassword']);
    userService.getProfile.and.returnValue(of({ email: 'a@example.com', firstName: 'Ann', lastName: 'Lee' }));
    userService.updateProfile.and.returnValue(of({}));
    userService.changePassword.and.returnValue(of({ token: 'new-token' }));

    await TestBed.configureTestingModule({
      imports: [AccountComponent],
      providers: [{ provide: UserService, useValue: userService }],
    })
    .compileComponents();

    fixture = TestBed.createComponent(AccountComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('should load the profile and save a changed name', () => {
    expect(fixture.nativeElement.textContent).toContain('a@example.com');
    component.profileForm.patchValue({ firstName: 'Anna' });
    component.saveProfile();
    expect(userService.updateProfile).toHaveBeenCalledOnceWith({ firstName: 'Anna', lastName: 'Lee' });
  });

  it('should not save an empty name', () => {
    component.profileForm.patchValue({ firstName: '' });
    component.saveProfile();
    expect(userService.updateProfile).not.toHaveBeenCalled();
  });

  it('should refuse short or mismatched new passwords', () => {
    component.passwordForm.setValue({ currentPassword: 'old', newPassword: 'short', confirmPassword: 'short' });
    component.changePassword();
    component.passwordForm.setValue({ currentPassword: 'old', newPassword: 'longenough', confirmPassword: 'different' });
    component.changePassword();
    expect(userService.changePassword).not.toHaveBeenCalled();
  });

  it('should change the password and clear the form', () => {
    component.passwordForm.setValue({ currentPassword: 'old', newPassword: 'longenough', confirmPassword: 'longenough' });
    component.changePassword();
    expect(userService.changePassword).toHaveBeenCalledOnceWith({ currentPassword: 'old', newPassword: 'longenough' });
    expect(component.passwordForm.value.newPassword).toBeNull();
    expect(sessionStorage.getItem('authToken')).toBe('new-token');
  });
});
