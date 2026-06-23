import 'package:flutter/material.dart';
import '../../core/theme/app_styles.dart';

enum AppButtonVariant { primary, action, ghost }

class AppButton extends StatelessWidget {
  final VoidCallback? onPressed;
  final Widget child;
  final bool isSecondary;
  final bool isLoading;
  final AppButtonVariant? variant;

  const AppButton({
    super.key,
    required this.onPressed,
    required this.child,
    this.isSecondary = false,
    this.isLoading = false,
    this.variant,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final effectiveVariant =
        variant ??
        (isSecondary ? AppButtonVariant.ghost : AppButtonVariant.primary);

    final color = switch (effectiveVariant) {
      AppButtonVariant.primary => AppColors.black,
      AppButtonVariant.action => AppColors.accentYellow,
      AppButtonVariant.ghost => AppColors.white,
    };
    final onColor = switch (effectiveVariant) {
      AppButtonVariant.primary => AppColors.white,
      AppButtonVariant.action => AppColors.black,
      AppButtonVariant.ghost => AppColors.tertiary,
    };
    final border = effectiveVariant == AppButtonVariant.ghost
        ? Border.all(color: AppColors.fieldBorder)
        : null;
    final shadows = switch (effectiveVariant) {
      AppButtonVariant.primary => AppShadows.blackButton,
      AppButtonVariant.action => AppShadows.yellowButton,
      AppButtonVariant.ghost => <BoxShadow>[],
    };

    return Semantics(
      button: true,
      enabled: onPressed != null && !isLoading,
      child: AnimatedContainer(
        duration: AppMotion.durationFast,
        curve: AppMotion.enterCurve,
        height: 48,
        decoration: BoxDecoration(
          color: color,
          border: border,
          borderRadius: AppRadii.pillRadius,
          boxShadow: onPressed == null || isLoading ? [] : shadows,
        ),
        child: FilledButton(
          onPressed: isLoading ? null : onPressed,
          style: FilledButton.styleFrom(
            backgroundColor: Colors.transparent,
            foregroundColor: onColor,
            disabledBackgroundColor: Colors.transparent,
            disabledForegroundColor: onColor.withValues(alpha: 0.5),
            shape: RoundedRectangleBorder(borderRadius: AppRadii.pillRadius),
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s20),
            elevation: 0,
            shadowColor: Colors.transparent,
          ),
          child: isLoading
              ? SizedBox(
                  height: 24,
                  width: 24,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: onColor,
                  ),
                )
              : DefaultTextStyle(
                  style: theme.textTheme.bodyMedium!.copyWith(
                    color: onColor,
                    fontWeight: FontWeight.w600,
                  ),
                  child: child,
                ),
        ),
      ),
    );
  }
}

class AppTextButton extends StatelessWidget {
  final VoidCallback? onPressed;
  final Widget child;

  const AppTextButton({
    super.key,
    required this.onPressed,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return TextButton(
      onPressed: onPressed,
      style: TextButton.styleFrom(
        foregroundColor: AppColors.tertiary,
        minimumSize: const Size(48, 48), // Accessibility minimum
        shape: RoundedRectangleBorder(borderRadius: AppRadii.pillRadius),
        textStyle: theme.textTheme.bodyMedium?.copyWith(
          fontWeight: FontWeight.w500,
        ),
      ),
      child: child,
    );
  }
}
