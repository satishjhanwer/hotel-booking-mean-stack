import { CommonModule } from "@angular/common";
import { ChangeDetectorRef, Component, OnInit } from "@angular/core";
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterModule } from "@angular/router";
import { AuthService } from "../../services/auth.service";
import { SnackbarService } from "../../services/snackbar.service";

// Without a token this page asks for a reset link; the link opens it again with a token to set the password
@Component({
    selector: "app-password-reset",
    templateUrl: "./password-reset.component.html",
    imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule]
})
export class PasswordResetComponent implements OnInit {
  token: string | null = null;
  message = "";
  emailForm: FormGroup;
  passwordForm: FormGroup;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private authService: AuthService,
    private snackbar: SnackbarService,
    private cdr: ChangeDetectorRef
  ) {
    this.emailForm = this.fb.group({ email: ["", [Validators.required, Validators.email]] });
    this.passwordForm = this.fb.group(
      {
        newPassword: ["", [Validators.required, Validators.minLength(6)]],
        confirmPassword: ["", Validators.required],
      },
      { validators: form => (form.value.newPassword === form.value.confirmPassword ? null : { mismatch: true }) }
    );
  }

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      this.token = params.get("token");
      this.cdr.markForCheck();
    });
  }

  sendLink(): void {
    if (this.emailForm.invalid) {
      return;
    }
    this.authService.forgotPassword(this.emailForm.value.email).subscribe({
      next: ({ message }) => {
        this.message = message;
        this.cdr.detectChanges();
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not request a reset link."),
    });
  }

  resetPassword(): void {
    if (this.passwordForm.invalid || !this.token) {
      return;
    }
    this.authService.resetPassword(this.token, this.passwordForm.value.newPassword).subscribe({
      next: ({ message }) => {
        this.snackbar.showMessage(message);
        this.router.navigate(["/login"]);
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not change your password."),
    });
  }
}
