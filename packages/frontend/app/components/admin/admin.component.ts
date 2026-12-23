import { ChangeDetectorRef, Component, OnInit } from "@angular/core";
import { FormArray, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
import { UserService } from "../../services/user.service";
import { BookingService } from "../../services/booking.service";
import { HotelService } from "../../services/hotel.service";
import { SessionService } from "../../services/session.service";
import { SnackbarService } from "../../services/snackbar.service";
import { CommonModule } from "@angular/common";

@Component({
    selector: "app-admin",
    styleUrl: "./admin.component.scss",
    templateUrl: "./admin.component.html",
    imports: [FormsModule, ReactiveFormsModule, CommonModule]
})
export class AdminComponent implements OnInit {
  hotelFormOpen = false;
  editingHotel: any = null; // null while adding a new hotel
  users: any[] = [];
  hotels: any[] = [];
  bookings: any[] = [];
  bookingsError = "";
  hotelsError = "";
  usersError = "";
  hotelForm: FormGroup;
  ownId?: string;
  editing: any = null; // the booking whose edit form is open
  editRoomTypes: string[] = [];
  bookingForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private hotelService: HotelService,
    private userService: UserService,
    private bookingService: BookingService,
    private snackbar: SnackbarService,
    private sessionService: SessionService,
    private cdr: ChangeDetectorRef,
  ) {
    this.hotelForm = this.fb.group({
      name: ["", Validators.required],
      city: ["", Validators.required],
      state: ["", Validators.required],
      address: ["", Validators.required],
      zip: ["", [Validators.required, Validators.pattern(/^[0-9]+$/)]],
      rate: ["", [Validators.required, Validators.pattern(/^[0-9]+$/)]],
      roomCount: ["", [Validators.required, Validators.pattern(/^[0-9]+$/)]],
      roomTypes: this.fb.array([]),
    });
    this.bookingForm = this.fb.group({
      roomType: ["", Validators.required],
      checkInDate: ["", Validators.required],
      checkOutDate: ["", Validators.required],
      status: "",
      paymentStatus: "",
    });
  }

  get roomTypes(): FormArray {
    return this.hotelForm.get("roomTypes") as FormArray;
  }

  addRoomType(room: any = {}): void {
    this.roomTypes.push(
      this.fb.group({
        type: [room.type ?? "", Validators.required],
        price: [room.price ?? "", [Validators.required, Validators.pattern(/^[1-9][0-9]*$/)]],
        count: [room.count ?? "", [Validators.required, Validators.pattern(/^[1-9][0-9]*$/)]],
      })
    );
    this.hotelForm.get("roomCount")!.disable(); // the total then comes from the room types
  }

  removeRoomType(index: number): void {
    this.roomTypes.removeAt(index);
    if (!this.roomTypes.length) {
      this.hotelForm.get("roomCount")!.enable();
    }
  }

  openHotelForm(hotel: any = null): void {
    this.roomTypes.clear();
    this.hotelForm.reset();
    this.hotelForm.get("roomCount")!.enable();
    if (hotel) {
      const { name, address, zip, city, state, rate, roomCount } = hotel;
      this.hotelForm.patchValue({ name, address, zip, city, state, rate, roomCount });
      hotel.roomTypes.forEach((room: any) => this.addRoomType(room));
    }
    this.editingHotel = hotel;
    this.hotelFormOpen = true;
    this.cdr.detectChanges();
    document.getElementById("hotelName")?.focus(); // also scrolls to the form
  }

  ngOnInit(): void {
    this.ownId = this.sessionService.getUserProfile()?.id;
    this.getHotels();
    this.getUsers();
    this.getBookings();
  }

  getHotels(): void {
    this.hotelsError = "";
    this.hotelService.getHotels().subscribe({
      next: hotels => {
        this.hotels = Array.isArray(hotels) ? hotels : [];
        this.cdr.detectChanges();
      },
      error: error => {
        this.hotels = [];
        this.hotelsError = error.error?.message ?? "Could not load hotels. Check that the backend is running.";
        this.cdr.detectChanges();
      },
    });
  }

  getUsers(): void {
    this.usersError = "";
    this.userService.getAllUsers().subscribe({
      next: users => {
        this.users = Array.isArray(users) ? users : [];
        this.cdr.detectChanges();
      },
      error: error => {
        this.users = [];
        this.usersError = error.error?.message ?? "Could not load users. Check your admin access.";
        this.cdr.detectChanges();
      },
    });
  }

  getBookings(): void {
    this.bookingsError = "";
    this.bookingService.getEveryonesBookings().subscribe({
      next: bookings => {
        this.bookings = Array.isArray(bookings) ? bookings : [];
        this.cdr.detectChanges();
      },
      error: error => {
        this.bookings = [];
        this.bookingsError = error.error?.message ?? "Could not load bookings.";
        this.cdr.detectChanges();
      },
    });
  }

  hasEnded(booking: any): boolean {
    return new Date(booking.checkOutDate) <= new Date();
  }

  cancelBooking(booking: any): void {
    const guest = booking.user?.email ?? "a deleted user";
    if (!confirm(`Cancel the booking for ${guest} at ${booking.hotel?.name ?? "a deleted hotel"}?`)) {
      return;
    }
    this.bookingService.cancelAsAdmin(booking._id).subscribe({
      next: () => {
        this.editing = null; // saving an open form would restore the booking
        this.getBookings();
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not cancel the booking."),
    });
  }

  editBooking(booking: any): void {
    const { roomType, checkInDate, checkOutDate, status, paymentStatus } = booking;
    const types: string[] = booking.hotel.roomTypes?.length ? booking.hotel.roomTypes.map((room: any) => room.type) : ["Standard"];
    this.editRoomTypes = [...new Set([roomType, ...types])];
    this.bookingForm.setValue({
      roomType,
      checkInDate: checkInDate.slice(0, 10),
      checkOutDate: checkOutDate.slice(0, 10),
      status,
      paymentStatus,
    });
    this.editing = booking;
    this.cdr.detectChanges();
    document.getElementById("editRoomType")?.focus(); // also scrolls to the form
  }

  saveBooking(): void {
    if (this.bookingForm.invalid) {
      this.snackbar.showMessage("Choose both a check-in and a check-out date.");
      return;
    }
    this.bookingService.updateAsAdmin(this.editing._id, this.bookingForm.value).subscribe({
      next: () => {
        this.editing = null;
        this.snackbar.showMessage("Booking updated.");
        this.getBookings();
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not update the booking."),
    });
  }

  saveHotel(): void {
    if (this.hotelForm.valid) {
      const save = this.editingHotel
        ? this.hotelService.updateHotel(this.editingHotel._id, this.hotelForm.value)
        : this.hotelService.addHotel(this.hotelForm.value);
      save.subscribe({
        next: () => {
          this.hotelFormOpen = false;
          this.snackbar.showMessage("Hotel saved.");
          this.getHotels();
          this.getBookings(); // they show the hotel's name and room types
        },
        error: error => this.snackbar.showMessage(error.error?.message ?? "Could not save the hotel."),
      });
    } else {
      this.hotelForm.markAllAsTouched();
    }
  }

  deleteHotel(hotel: any): void {
    if (!confirm(`Delete ${hotel.name}? This cannot be undone.`)) {
      return;
    }
    this.hotelService.deleteHotel(hotel._id).subscribe({
      next: () => {
        this.getHotels();
        this.getBookings();
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not delete the hotel."),
    });
  }

  toggleAdmin(user: any): void {
    const question = user.isAdmin
      ? `Remove admin rights from ${user.email}?`
      : `Make ${user.email} an admin? They will be able to manage all hotels, bookings and users.`;
    if (!confirm(question)) {
      return;
    }
    this.userService.setAdmin(user._id, !user.isAdmin).subscribe({
      next: () => this.getUsers(),
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not change the admin rights."),
    });
  }

  deleteUser(user: any): void {
    if (!confirm(`Delete ${user.email} and all their bookings? This cannot be undone.`)) {
      return;
    }
    this.userService.deleteUser(user._id).subscribe({
      next: () => {
        this.getUsers();
        this.getBookings();
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not delete the user."),
    });
  }
}
