import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/http/problem-details';
import { AuthService } from '../../core/auth/auth.service';
import { ScAlertComponent, ScButtonComponent, ScInputComponent, ScToggleComponent } from '../../shared/ui/auth-controls';

const matchingPasswords: ValidatorFn = (group): ValidationErrors | null => {
  const password = group.get('password');
  const confirm = group.get('confirmPassword');
  if (!password || !confirm || !confirm.value) return null;
  const errors = { ...(confirm.errors ?? {}) };
  if (password.value !== confirm.value) {
    confirm.setErrors({ ...errors, mismatch: true }, { emitEvent: false });
    return { mismatch: true };
  }
  if (errors['mismatch']) { delete errors['mismatch']; confirm.setErrors(Object.keys(errors).length ? errors : null, { emitEvent: false }); }
  return null;
};
@Component({ selector: 'sc-signup-page', standalone: true, imports: [ReactiveFormsModule, RouterLink, ScButtonComponent, ScAlertComponent, ScToggleComponent, ScInputComponent], templateUrl: './signup-page.html', styleUrl: './auth-page.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class SignupPage {
  private readonly auth = inject(AuthService); private readonly router = inject(Router);
  readonly pending = signal(false); readonly created = signal(false); readonly errorMessage = signal(''); readonly showPassword = signal(false); readonly showConfirm = signal(false); readonly credentials = signal<{email:string;password:string}|null>(null);
  readonly form = new FormGroup({ displayName: new FormControl('', {nonNullable:true,validators:[Validators.required]}), email: new FormControl('',{nonNullable:true,validators:[Validators.required,Validators.email]}), password: new FormControl('',{nonNullable:true,validators:[Validators.required]}), confirmPassword: new FormControl('',{nonNullable:true,validators:[Validators.required]}), termsAccepted: new FormControl(false,{nonNullable:true,validators:[Validators.requiredTrue]}) }, {validators:matchingPasswords});
  submit(): void { for(const control of Object.values(this.form.controls)){const errors={...(control.errors??{})};delete errors['server'];control.setErrors(Object.keys(errors).length?errors:null);}this.form.markAllAsTouched(); if(this.form.invalid)return; const {displayName,email,password}=this.form.getRawValue(); this.credentials.set({email,password}); this.pending.set(true); this.errorMessage.set(''); this.auth.register({displayName,email,password}).subscribe({next:()=>{this.pending.set(false);this.created.set(true);},error:(e:unknown)=>{this.pending.set(false);if(!(e instanceof ApiError)){this.errorMessage.set("Can't reach the server. Check your connection.");return;}if(e.status===409){this.form.controls.email.setErrors({server:'An account with this email already exists.'});}else if(e.status===400){for(const [field,msg] of Object.entries(e.fieldErrors)){const mapped=field==='name'||field==='displayName'?'displayName':field;const c=this.form.get(mapped);if(c)c.setErrors({server:msg.join(' ')});}}else this.errorMessage.set(e.status===0?"Can't reach the server. Check your connection.":'Something went wrong. Please try again.');}}); }
  continue(): void { const credentials=this.credentials(); if(!credentials)return; this.pending.set(true); this.auth.login({...credentials,rememberMe:false}).subscribe({next:()=>void this.router.navigate(['/dashboard']),error:()=>{this.pending.set(false);this.credentials.set(null);void this.router.navigate(['/login'],{queryParams:{email:credentials.email}});}}); }
  error(name:'displayName'|'email'|'password'|'confirmPassword'|'termsAccepted'):string {const c=this.form.controls[name];if(!c.touched)return '';if(c.hasError('mismatch'))return 'Confirm Password must match Password.';if(c.hasError('required'))return ({displayName:'Name is required.',email:'Email is required.',password:'Password is required.',confirmPassword:'Please confirm your password.'} as Record<string,string>)[name]??'';if(c.hasError('email'))return 'Please enter a valid email address.';return c.getError('server')??'';}
}
