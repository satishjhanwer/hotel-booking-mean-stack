import { ChangeDetectorRef, Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormControl, FormsModule, ReactiveFormsModule } from "@angular/forms";
import { HotelSearch, HotelService } from "../../services/hotel.service";
import { BookingService } from "../../services/booking.service";
import { Subscription } from "rxjs";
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
  checkIn = new FormControl("");
  checkOut = new FormControl("");
  today = new Date().toLocaleDateString("en-CA"); // local date as yyyy-mm-dd, the date input format
  hotels: any[] = [];
  bookings: any[] = [];
  searched: HotelSearch | null = null; // the search that the list shows, null when it shows all hotels
  total = 0;
  private page = 1;
  private hotelsRequest?: Subscription;
  reviewing: any = null; // the booking whose review form is open
  submitting = false;
  rating = new FormControl(5, { nonNullable: true });
  comment = new FormControl("", { nonNullable: true });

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
    const query = this.term.value?.trim();
    const checkInDate = this.checkIn.value;
    const checkOutDate = this.checkOut.value;
    if (!query && !checkInDate && !checkOutDate) {
      this.getHotels();
      return;
    }
    this.loadResults({ ...(query && { query }), ...(checkInDate && { checkInDate }), ...(checkOutDate && { checkOutDate }) }, 1);
  }

  showMore(): void {
    this.loadResults(this.searched!, this.page + 1);
  }

  private loadResults(search: HotelSearch, page: number): void {
    this.hotelsRequest?.unsubscribe(); // a slow earlier answer must not replace this one
    this.hotelsRequest = this.hotelService.searchHotels(search, page).subscribe({
      next: ({ hotels, total }) => {
        this.hotels = page === 1 ? hotels : [...this.hotels, ...hotels];
        this.searched = search;
        this.total = total;
        this.page = page;
        this.cdr.detectChanges();
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "The search failed. Please try again."),
    });
  }

  getHotels(): void {
    this.hotelsRequest?.unsubscribe();
    this.hotelsRequest = this.hotelService.getHotels().subscribe(hotels => {
      this.searched = null;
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

  canReview(booking: any): boolean {
    return booking.status === "confirmed" && !!booking.hotel && !booking.reviewed && this.hasEnded(booking);
  }

  openReview(booking: any): void {
    this.rating.reset();
    this.comment.reset();
    this.reviewing = booking;
  }

  submitReview(): void {
    this.submitting = true;
    this.bookingService.reviewStay(this.reviewing._id, { rating: this.rating.value, comment: this.comment.value }).subscribe({
      next: () => {
        this.submitting = false;
        this.reviewing = null;
        this.snackbar.showMessage("Thank you for your review!");
        this.getBookings();
      },
      error: error => {
        this.submitting = false;
        this.snackbar.showMessage(error.error?.message ?? "Could not save your review. Please try again.");
        this.cdr.detectChanges();
      },
    });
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
