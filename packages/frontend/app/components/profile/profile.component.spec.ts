import { ComponentFixture, TestBed } from '@angular/core/testing';

import { of } from 'rxjs';
import { BookingService } from '../../services/booking.service';
import { ProfileComponent } from './profile.component';

describe('ProfileComponent', () => {
  let component: ProfileComponent;
  let fixture: ComponentFixture<ProfileComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should cancel a booking only after confirmation', () => {
    const cancel = spyOn(TestBed.inject(BookingService), 'cancelBooking').and.returnValue(of({}) as any);
    const ask = spyOn(window, 'confirm').and.returnValue(false);
    component.cancelBooking({ _id: 'b1', hotel: null });
    expect(cancel).not.toHaveBeenCalled();

    ask.and.returnValue(true);
    component.cancelBooking({ _id: 'b1', hotel: null });
    expect(cancel).toHaveBeenCalledOnceWith('b1');
  });
});
