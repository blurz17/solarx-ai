using FluentValidation;
using SolarX.Application.Auth;
using SolarX.Domain.Identity;

namespace SolarX.Application.Validators;

public sealed class LoginCommandValidator : AbstractValidator<LoginCommand>
{
    public LoginCommandValidator()
    {
        RuleFor(command => command.Email)
            .NotEmpty().WithMessage("Email is required.")
            .MaximumLength(320)
            .EmailAddress().WithMessage("Enter a valid email address.");

        RuleFor(command => command.Password).NotEmpty().WithMessage("Password is required.");
    }
}

public sealed class RefreshSessionCommandValidator : AbstractValidator<RefreshSessionCommand>
{
    public RefreshSessionCommandValidator()
    {
        RuleFor(command => command.RefreshToken)
            .NotEmpty().WithMessage("Refresh token is required.")
            .MaximumLength(200);
    }
}

public sealed class ResetPasswordCommandValidator : AbstractValidator<ResetPasswordCommand>
{
    public ResetPasswordCommandValidator()
    {
        RuleFor(command => command.Email)
            .NotEmpty().WithMessage("Email is required.")
            .MaximumLength(320)
            .EmailAddress().WithMessage("Enter a valid email address.");

        RuleFor(command => command.NewPassword)
            .NotEmpty().WithMessage("New password is required.")
            .Custom((password, context) =>
            {
                if (string.IsNullOrEmpty(password))
                {
                    return;
                }

                foreach (var error in PasswordPolicy.Validate(password))
                {
                    context.AddFailure(error);
                }
            });

        RuleFor(command => command.ConfirmPassword)
            .NotEmpty().WithMessage("Confirm the new password.")
            .Must((command, confirm) => confirm == command.NewPassword)
            .WithMessage("Passwords do not match.");
    }
}

public sealed class ChangePasswordCommandValidator : AbstractValidator<ChangePasswordCommand>
{
    public ChangePasswordCommandValidator()
    {
        RuleFor(command => command.CurrentPassword).NotEmpty().WithMessage("Current password is required.");

        RuleFor(command => command.NewPassword)
            .NotEmpty().WithMessage("New password is required.")
            .Custom((password, context) =>
            {
                if (string.IsNullOrEmpty(password))
                {
                    return;
                }

                foreach (var error in PasswordPolicy.Validate(password))
                {
                    context.AddFailure(error);
                }
            });

        RuleFor(command => command.ConfirmPassword)
            .NotEmpty().WithMessage("Confirm the new password.")
            .Must((command, confirm) => confirm == command.NewPassword)
            .WithMessage("Passwords do not match.");
    }
}

public sealed class RegisterCommandValidator : AbstractValidator<RegisterCommand>
{
    public RegisterCommandValidator()
    {
        RuleFor(command => command.Email)
            .NotEmpty().WithMessage("Email is required.")
            .MaximumLength(320)
            .EmailAddress().WithMessage("Enter a valid email address.");

        RuleFor(command => command.Password)
            .NotEmpty().WithMessage("Password is required.")
            .Custom((password, context) =>
            {
                if (string.IsNullOrEmpty(password))
                {
                    return;
                }

                foreach (var error in PasswordPolicy.Validate(password))
                {
                    context.AddFailure(error);
                }
            });

        RuleFor(command => command.DisplayName).MaximumLength(120);
    }
}
