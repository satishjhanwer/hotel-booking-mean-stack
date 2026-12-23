import { ChangeDetectorRef, Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormControl, FormsModule, ReactiveFormsModule } from "@angular/forms";
import { HotelService } from "../../services/hotel.service";
import { BookingService } from "../../services/booking.service";
import { SnackbarService } from "../../services/snackbar.service";
import { RouterModule } from "@angular/router";

@Component({
    selector: "app-profile",
    styleUrl: "./profile.component.scss",
    templateUrl: "./profile.component.html",
    imports: [FormsModule, ReactiveFormsModule, CommonModule, RouterModule]
})
export class ProfileComponent implements OnInit {
  term = new FormControl("");
  hotels: any[] = [];
  bookings: any[] = [];

  constructor(
    private hotelService: HotelService,
    private bookingService: BookingService,
    private snackbar: SnackbarService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.getHotels();
    this.getBookings();
  }

  searchHotels(): void {
    const searchTerm = this.term.value?.trim();
    if (!searchTerm) {
      this.getHotels();
      return;
    }
    this.hotelService.searchHotels(searchTerm, 1, 10).subscribe(hotels => {
      this.hotels = hotels;
      this.cdr.detectChanges();
    });
  }

  getHotels(): void {
    this.hotelService.getHotels().subscribe(hotels => {
      this.hotels = hotels;
      this.cdr.detectChanges();
    });
  }

  getBookings(): void {
    this.bookingService.getAllBookings().subscribe(bookings => {
      this.bookings = bookings;
      this.cdr.detectChanges();
    });
  }

  payBooking(bookingId: string): void {
    this.bookingService.payBooking(bookingId).subscribe({
      next: () => {
        this.snackbar.showMessage("Payment successful!");
        this.getBookings();
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "Payment failed. Please try again."),
    });
  }

  hasEnded(booking: any): boolean {
    return new Date(booking.checkOutDate) <= new Date();
  }

  cancelBooking(booking: any): void {
    if (!confirm(`Cancel your booking at ${booking.hotel?.name ?? "this hotel"}? This cannot be undone.`)) {
      return;
    }
    this.bookingService.cancelBooking(booking._id).subscribe({
      next: () => this.getBookings(),
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not cancel the booking."),
    });
  }
}
