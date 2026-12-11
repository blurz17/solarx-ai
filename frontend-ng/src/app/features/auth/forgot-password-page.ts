import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators, ValidatorFn } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/http/problem-details';
import { AuthService } from '../../core/auth/auth.service';
import { AuthStore } from '../../core/auth/auth-store';
import { ScAlertComponent, ScButtonComponent } from '../../shared/ui/auth-controls';

const match:ValidatorFn=group=>group.get('newPassword')?.value===group.get('confirmPassword')?.value?null:{mismatch:true};
@Component({selector:'sc-forgot-password-page',standalone:true,imports:[ReactiveFormsModule,RouterLink,ScButtonComponent,ScAlertComponent],templateUrl:'./forgot-password-page.html',styleUrl:'./auth-page.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class ForgotPasswordPage{
 private readonly auth=inject(AuthService);private readonly store=inject(AuthStore);readonly pending=signal(false);readonly success=signal(false);readonly errorMessage=signal('');readonly showPassword=signal(false);
 readonly form=new FormGroup({email:new FormControl('',{nonNullable:true,validators:[Validators.required,Validators.email]}),newPassword:new FormControl('',{nonNullable:true,validators:[Validators.required]}),confirmPassword:new FormControl('',{nonNullable:true,validators:[Validators.required]})},{validators:match});
 submit():void{this.form.markAllAsTouched();if(this.form.invalid)return;this.pending.set(true);this.errorMessage.set('');this.auth.resetPassword(this.form.getRawValue()).subscribe({next:()=>{this.pending.set(false);this.success.set(true);this.store.clearSession();},error:(e:unknown)=>{this.pending.set(false);if(e instanceof ApiError&&e.status===404)this.errorMessage.set("Email doesn't exist. Contact admin.");else if(e instanceof ApiError&&e.status===400){for(const [field,messages]of Object.entries(e.fieldErrors)){const c=this.form.get(field);if(c)c.setErrors({server:messages.join(' ')});}}else this.errorMessage.set(e instanceof ApiError&&e.status===0?"Can't reach the server. Check your connection.":'Something went wrong. Please try again.');}});}
}
