import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators, ValidatorFn } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/http/problem-details';
import { AuthService } from '../../core/auth/auth.service';
import { AuthStore } from '../../core/auth/auth-store';
import { ScAlertComponent, ScButtonComponent, ScInputComponent } from '../../shared/ui/auth-controls';

const match:ValidatorFn=group=>{const password=group.get('newPassword');const confirm=group.get('confirmPassword');if(!password||!confirm||!confirm.value)return null;const errors={...(confirm.errors??{})};if(password.value!==confirm.value){confirm.setErrors({...errors,mismatch:true},{emitEvent:false});return {mismatch:true};}if(errors['mismatch']){delete errors['mismatch'];confirm.setErrors(Object.keys(errors).length?errors:null,{emitEvent:false});}return null;};
@Component({selector:'sc-forgot-password-page',standalone:true,imports:[ReactiveFormsModule,RouterLink,ScButtonComponent,ScAlertComponent,ScInputComponent],templateUrl:'./forgot-password-page.html',styleUrl:'./auth-page.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class ForgotPasswordPage{
 private readonly auth=inject(AuthService);private readonly store=inject(AuthStore);readonly pending=signal(false);readonly success=signal(false);readonly errorMessage=signal('');readonly showPassword=signal(false);
 readonly form=new FormGroup({email:new FormControl('',{nonNullable:true,validators:[Validators.required,Validators.email]}),newPassword:new FormControl('',{nonNullable:true,validators:[Validators.required]}),confirmPassword:new FormControl('',{nonNullable:true,validators:[Validators.required]})},{validators:match});
  submit():void{for(const control of Object.values(this.form.controls)){const errors={...(control.errors??{})};delete errors['server'];control.setErrors(Object.keys(errors).length?errors:null);}this.form.markAllAsTouched();if(this.form.invalid)return;this.pending.set(true);this.errorMessage.set('');this.auth.resetPassword(this.form.getRawValue()).subscribe({next:()=>{this.pending.set(false);this.success.set(true);this.store.clearSession();},error:(e:unknown)=>{this.pending.set(false);if(e instanceof ApiError&&e.status===404)this.errorMessage.set("Email doesn't exist. Contact admin.");else if(e instanceof ApiError&&e.status===400){for(const [field,messages]of Object.entries(e.fieldErrors)){const c=this.form.get(field);if(c)c.setErrors({server:messages.join(' ')});}}else this.errorMessage.set(e instanceof ApiError&&e.status===0?"Can't reach the server. Check your connection.":'Something went wrong. Please try again.');}});}
 fieldError(name:'email'|'newPassword'|'confirmPassword'):string{const control=this.form.controls[name];if(!control.touched)return '';if(control.hasError('required'))return name==='email'?'Email is required.':name==='newPassword'?'Password is required.':'Please confirm your password.';if(control.hasError('email'))return 'Please enter a valid email address.';return control.getError('server')??'';}
}
