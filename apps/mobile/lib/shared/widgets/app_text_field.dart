import 'package:flutter/material.dart';
import '../../core/theme/app_styles.dart';

class AppTextField extends StatefulWidget {
  final TextEditingController? controller;
  final String labelText;
  final Widget? prefixIcon;
  final Widget? suffixIcon;
  final bool obscureText;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final Iterable<String>? autofillHints;
  final String? Function(String?)? validator;
  final void Function(String)? onFieldSubmitted;
  final bool autofocus;
  final String? hintText;

  const AppTextField({
    super.key,
    this.controller,
    required this.labelText,
    this.prefixIcon,
    this.suffixIcon,
    this.obscureText = false,
    this.keyboardType,
    this.textInputAction,
    this.autofillHints,
    this.validator,
    this.onFieldSubmitted,
    this.autofocus = false,
    this.hintText,
  });

  @override
  State<AppTextField> createState() => _AppTextFieldState();
}

class _AppTextFieldState extends State<AppTextField> {
  final FocusNode _focusNode = FocusNode();
  bool _isFocused = false;
  String? _errorText;

  @override
  void initState() {
    super.initState();
    _focusNode.addListener(() {
      setState(() {
        _isFocused = _focusNode.hasFocus;
      });
    });
  }

  @override
  void dispose() {
    _focusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final inputTheme = theme.inputDecorationTheme;

    Color borderColor = AppColors.fieldBorder;

    if (_errorText != null) {
      borderColor = theme.colorScheme.error;
    } else if (_isFocused) {
      borderColor = AppColors.accentYellow;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        AnimatedContainer(
          duration: AppMotion.durationFast,
          curve: AppMotion.enterCurve,
          decoration: BoxDecoration(
            color: inputTheme.fillColor ?? AppColors.fieldFill,
            borderRadius: AppRadii.pillRadius,
            border: Border.all(color: borderColor),
          ),
          child: TextFormField(
            controller: widget.controller,
            focusNode: _focusNode,
            autofocus: widget.autofocus,
            obscureText: widget.obscureText,
            keyboardType: widget.keyboardType,
            textInputAction: widget.textInputAction,
            autofillHints: widget.autofillHints,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: AppColors.black,
              fontSize: 13,
              fontWeight: FontWeight.w400,
            ),
            cursorColor: AppColors.accentYellowInk,
            decoration: InputDecoration(
              labelText: widget.labelText,
              hintText: widget.hintText,
              prefixIcon: widget.prefixIcon != null
                  ? IconTheme(
                      data: IconThemeData(
                        size: 18,
                        color: _isFocused
                            ? AppColors.accentYellowInk
                            : AppColors.tertiary,
                      ),
                      child: widget.prefixIcon!,
                    )
                  : null,
              suffixIcon: widget.suffixIcon,
              border: InputBorder.none,
              enabledBorder: InputBorder.none,
              focusedBorder: InputBorder.none,
              errorBorder: InputBorder.none,
              focusedErrorBorder: InputBorder.none,
              contentPadding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.s16,
                vertical: 10,
              ),
              floatingLabelStyle: theme.textTheme.labelSmall?.copyWith(
                color: _errorText != null
                    ? theme.colorScheme.error
                    : AppColors.accentYellowInk,
                fontWeight: FontWeight.w500,
              ),
              labelStyle: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.muted,
                fontSize: 13,
                fontWeight: FontWeight.w400,
              ),
              hintStyle: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.muted,
                fontSize: 13,
              ),
              errorStyle: const TextStyle(height: 0, fontSize: 0),
            ),
            validator: (value) {
              String? error;
              if (widget.validator != null) {
                error = widget.validator!(value);
              }
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (mounted && _errorText != error) {
                  setState(() => _errorText = error);
                }
              });
              return error;
            },
            onFieldSubmitted: widget.onFieldSubmitted,
          ),
        ),
        AnimatedOpacity(
          opacity: _errorText != null ? 1.0 : 0.0,
          duration: AppMotion.durationFast,
          curve: AppMotion.enterCurve,
          child: AnimatedSize(
            duration: AppMotion.durationFast,
            curve: AppMotion.enterCurve,
            alignment: Alignment.topCenter,
            child: _errorText != null
                ? Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(
                      _errorText!,
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: theme.colorScheme.error,
                      ),
                    ),
                  )
                : const SizedBox(width: double.infinity, height: 0),
          ),
        ),
      ],
    );
  }
}
