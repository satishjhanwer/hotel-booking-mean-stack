import { ComponentFixture, TestBed } from '@angular/core/testing';

import { of, throwError } from 'rxjs';
import { BookingService } from '../../services/booking.service';
import { HotelService } from '../../services/hotel.service';
import { SnackbarService } from '../../services/snackbar.service';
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

  it('should list bookings and offer Cancel only for active ones', () => {
    const service = TestBed.inject(BookingService);
    const active = { _id: 'b1', status: 'confirmed', checkOutDate: '2999-01-01', user: null, hotel: null };
    const list = [active, { ...active, status: 'cancelled' }, { ...active, checkOutDate: '2000-01-01' }];
    spyOn(service, 'getEveryonesBookings').and.returnValue(of(list));
    const cancel = spyOn(service, 'cancelAsAdmin').and.returnValue(of({}));
    const ask = spyOn(window, 'confirm').and.returnValue(false);
    component.getBookings();

    const links = [...fixture.nativeElement.querySelectorAll('a')].filter(a => a.textContent === 'Cancel');
    expect(links.length).toBe(1);
    links[0].click();
    expect(cancel).not.toHaveBeenCalled();
    ask.and.returnValue(true);
    links[0].click();
    expect(cancel).toHaveBeenCalledOnceWith('b1');
  });

  it('should edit a booking, and keep the form open when the change is refused', () => {
    const service = TestBed.inject(BookingService);
    const message = spyOn(TestBed.inject(SnackbarService), 'showMessage');
    const booking = {
      _id: 'b1', user: null, roomType: 'Queen', status: 'cancelled', paymentStatus: 'pending',
      checkInDate: '2999-01-02T00:00:00.000Z', checkOutDate: '2999-01-05T00:00:00.000Z',
      hotel: { name: 'H', roomTypes: [{ type: 'Queen' }, { type: 'Suite' }] },
    };
    spyOn(service, 'getEveryonesBookings').and.returnValue(of([booking, { ...booking, hotel: null }]));
    component.getBookings();
    const links = [...fixture.nativeElement.querySelectorAll('a')].filter(a => a.textContent === 'Edit');
    expect(links.length).toBe(1);
    links[0].click();
    expect([...fixture.nativeElement.querySelectorAll('#editRoomType option')].map(o => o.textContent)).toEqual(['Queen', 'Suite']);

    const update = spyOn(service, 'updateAsAdmin').and.returnValue(throwError(() => ({ error: { message: 'No rooms available' } })));
    component.bookingForm.patchValue({ roomType: 'Suite', status: 'confirmed' });
    component.saveBooking();
    expect(message).toHaveBeenCalledWith('No rooms available');
    expect(component.editing).toBe(booking);

    update.and.returnValue(of({}));
    component.saveBooking();
    expect(update).toHaveBeenCalledWith('b1', {
      roomType: 'Suite', checkInDate: '2999-01-02', checkOutDate: '2999-01-05', status: 'confirmed', paymentStatus: 'pending',
    });
    expect(component.editing).toBeNull();

    links[0].click();
    component.bookingForm.patchValue({ checkInDate: '' });
    component.saveBooking();
    expect(update).toHaveBeenCalledTimes(2);
  });

  it('should change admin rights after confirmation, but offer nothing for your own account', () => {
    const service = TestBed.inject(UserService);
    const users = [{ _id: 'me', isAdmin: true }, { _id: 'u1', isAdmin: false }, { _id: 'u2', isAdmin: true }];
    spyOn(service, 'getAllUsers').and.returnValue(of(users));
    const setAdmin = spyOn(service, 'setAdmin').and.returnValue(of({}));
    const ask = spyOn(window, 'confirm').and.returnValue(false);
    component.ownId = 'me';
    component.getUsers();

    const links = () => [...fixture.nativeElement.querySelectorAll('a')].filter(a => a.textContent.includes('Admin'));
    expect(links().map(a => a.textContent)).toEqual(['Make Admin', 'Remove Admin']);
    links()[0].click();
    expect(setAdmin).not.toHaveBeenCalled();
    ask.and.returnValue(true);
    links()[0].click();
    links()[1].click();
    expect(setAdmin.calls.allArgs()).toEqual([['u1', true], ['u2', false]]);
  });

  it('should send room types, and refuse incomplete ones', () => {
    const addHotel = spyOn(TestBed.inject(HotelService), 'addHotel').and.returnValue(of({}));
    const hotel = { name: 'H', city: 'C', state: 'S', address: 'A', zip: '1', rate: '100', roomCount: '2' };
    component.hotelForm.patchValue(hotel);
    component.addRoomType();
    component.createHotel();
    expect(addHotel).not.toHaveBeenCalled();

    component.roomTypes.at(0).setValue({ type: 'Suite', price: '200' });
    component.createHotel();
    expect(addHotel).toHaveBeenCalledOnceWith({ ...hotel, roomTypes: [{ type: 'Suite', price: '200' }] });
    expect(component.roomTypes.length).toBe(0);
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
