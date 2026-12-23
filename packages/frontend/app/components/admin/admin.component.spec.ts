import { ComponentFixture, TestBed } from '@angular/core/testing';

import { of } from 'rxjs';
import { HotelService } from '../../services/hotel.service';
import { UserService } from '../../services/user.service';
import { AdminComponent } from './admin.component';

describe('AdminComponent', () => {
  let component: AdminComponent;
  let fixture: ComponentFixture<AdminComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AdminComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should delete only after confirmation', () => {
    const deleteHotel = spyOn(TestBed.inject(HotelService), 'deleteHotel').and.returnValue(of({}));
    const deleteUser = spyOn(TestBed.inject(UserService), 'deleteUser').and.returnValue(of({}));
    const ask = spyOn(window, 'confirm').and.returnValue(false);
    component.deleteHotel({ _id: 'h1', name: 'H' });
    component.deleteUser({ _id: 'u1', email: 'a@example.com' });
    expect(deleteHotel).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();

    ask.and.returnValue(true);
    component.deleteHotel({ _id: 'h1', name: 'H' });
    component.deleteUser({ _id: 'u1', email: 'a@example.com' });
    expect(deleteHotel).toHaveBeenCalledOnceWith('h1');
    expect(deleteUser).toHaveBeenCalledOnceWith('u1');
  });
});
