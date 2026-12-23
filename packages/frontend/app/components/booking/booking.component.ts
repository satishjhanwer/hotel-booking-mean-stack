import { CommonModule } from "@angular/common";
import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { AbstractControl, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, ValidationErrors, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterModule } from "@angular/router";
import { catchError, map, of, switchMap } from "rxjs";
import { HotelService } from "../../services/hotel.service";
import { BookingService } from "../../services/booking.service";
import { SessionService } from "../../services/session.service";
import { SnackbarService } from "../../services/snackbar.service";

@Component({
    selector: "app-booking",
    styleUrl: "./booking.component.scss",
    templateUrl: "./booking.component.html",
    imports: [FormsModule, ReactiveFormsModule, CommonModule, RouterModule]
})
export class BookingComponent implements OnInit {
  hotel: any;
  hotelBooking = false;
  confirmBooking = false;
  paymentForm!: FormGroup;
  hotelId: string | null = null;
  currentYear = new Date().getFullYear();
  currentMonth = new Date().getMonth() + 1;
  booking: any = null;
  submitting = false;
  roomTypes: { type: string; price: number }[] = [];
  today = new Date().toLocaleDateString("en-CA"); // local date as yyyy-mm-dd, the date input format
  years = [...Array(10).keys()].map(i => i + this.currentYear);
  months = [...Array(12).keys()].map(i => new Date(0, i).toLocaleString("en", { month: "long" }));
  isAdmin = inject(SessionService).isAdmin();
  private route = inject(ActivatedRoute);

  constructor(
    private router: Router,
    private fb: FormBuilder,
    private hotelService: HotelService,
    private bookingService: BookingService,
    private snackbar: SnackbarService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.hotelId = this.route.snapshot.paramMap.get("id");
    if (this.hotelId) {
      this.loadHotelDetails(this.hotelId);
    }
  }

  initForm(): void {
    this.paymentForm = this.fb.group({
      roomType: ["", Validators.required],
      checkInDate: [this.searchedDate("checkInDate"), Validators.required],
      checkOutDate: [this.searchedDate("checkOutDate"), Validators.required],
      creditCardName: ["", Validators.required],
      expiryYear: [this.currentYear, Validators.required],
      expiryMonth: [this.months[this.currentMonth - 1],Validators.required],
      securityCode: ["", [Validators.required, Validators.pattern(/^\d{3,4}$/)]],
      creditCard: ["", [Validators.required, Validators.pattern(/^[0-9]+$/), Validators.minLength(15), Validators.maxLength(19)]],
    }, { validators: form => this.validateDates(form) });
  }

  // A date from the hotel search. Anything else in the address is ignored, because the date field would look empty
  private searchedDate(name: string): string {
    const date = this.route.snapshot.queryParamMap.get(name) ?? "";
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
  }

  // yyyy-mm-dd strings compare in date order
  validateDates(form: AbstractControl): ValidationErrors | null {
    const { checkInDate, checkOutDate } = form.value;
    if (checkInDate && checkInDate < this.today) {
      return { dates: "Check-in cannot be in the past." };
    }
    if (checkInDate && checkOutDate && checkOutDate <= checkInDate) {
      return { dates: "Check-out must be after check-in." };
    }
    return null;
  }

  get nights(): number {
    return (Date.parse(this.booking.checkOutDate) - Date.parse(this.booking.checkInDate)) / 86_400_000;
  }

  get total(): number {
    const price = this.roomTypes.find(room => room.type === this.booking.roomType)?.price ?? this.hotel.rate;
    return price * this.nights;
  }

  get averageRating(): number {
    return this.hotel.reviews.reduce((sum: number, review: any) => sum + review.rating, 0) / this.hotel.reviews.length;
  }

  loadHotelDetails(hotelId: string): void {
    this.hotelService.getHotelDetails(hotelId).subscribe((data: any) => {
      this.hotel = data;
      // Hotels added from the admin page have no room types
      this.roomTypes = data.roomTypes?.length ? data.roomTypes : [{ type: "Standard", price: data.rate }];
      this.cdr.detectChanges();
    });
  }

  removeReview(review: any): void {
    if (!confirm(`Remove the review by ${review.user?.firstName ?? "a former guest"}? This cannot be undone.`)) {
      return;
    }
    this.hotelService.removeReview(this.hotel._id, review._id).subscribe({
      next: () => {
        this.snackbar.showMessage("Review removed.");
        this.loadHotelDetails(this.hotel._id);
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not remove the review."),
    });
  }

  bookHotel(): void {
    if (this.paymentForm.valid) {
      // Card details stay in the browser: payment is simulated and the API must never receive them
      const { roomType, checkInDate, checkOutDate } = this.paymentForm.value;
      this.submitting = true;
      this.bookingService
        .createBooking({ roomType, checkInDate, checkOutDate, hotel: this.hotelId })
        .pipe(
          switchMap(booking =>
            this.bookingService.payBooking(booking._id).pipe(
              map(() => "Booking confirmed and paid!"),
              catchError(() => of("Booking saved, but the payment failed. You can pay from this page."))
            )
          )
        )
        .subscribe({
          next: message => {
            this.snackbar.showMessage(message);
            this.router.navigate(["/profile"]);
          },
          error: error => {
            this.submitting = false;
            this.snackbar.showMessage(error.error?.message ?? "Booking failed. Please try again.");
            this.cdr.detectChanges();
          },
        });
    }
  }

  backToSearch(): void {
    this.router.navigate(["/profile"]);
  }

  proceed(): void {
    if (this.paymentForm.valid) {
      this.booking = this.paymentForm.value;
      this.confirmBooking = true;
    }
  }
}
