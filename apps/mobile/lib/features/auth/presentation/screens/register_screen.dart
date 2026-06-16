import 'package:awesome_snackbar_content/awesome_snackbar_content.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:mobile/core/navigation/app_router.dart';
import 'package:mobile/core/theme/app_styles.dart';
import 'package:mobile/features/auth/presentation/providers/auth_provider.dart';
import 'package:mobile/shared/widgets/app_button.dart';
import 'package:mobile/shared/widgets/app_card.dart';
import 'package:mobile/shared/widgets/app_text_field.dart';
import 'package:tabler_icons_plus/tabler_icons_plus.dart';

const _contactNumberPattern = r'^[0-9+()\-\s]{7,20}$';

class _SignupRoleOption {
  const _SignupRoleOption({
    required this.name,
    required this.description,
    required this.icon,
  });

  final String name;
  final String description;
  final IconData icon;
}

const _signupRoles = [
  _SignupRoleOption(
    name: 'Passenger',
    description: 'Book tricycle rides from a TODA near you',
    icon: TablerIcons.user,
  ),
  _SignupRoleOption(
    name: 'Driver',
    description: 'Join a TODA, manage your queue, and accept bookings',
    icon: TablerIcons.motorbike,
  ),
  _SignupRoleOption(
    name: 'Officer',
    description: 'Manage a TODA\'s drivers, queue, dues, and announcements',
    icon: TablerIcons.shield,
  ),
];

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _contactNumberController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  String? _selectedRole;
  bool _privacyConsentAccepted = false;
  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _contactNumberController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  String _errorMessage(Object? error) {
    if (error is DioException) {
      final data = error.response?.data;
      if (data is Map<String, dynamic>) {
        final message = data['message'] ?? data['error'];
        if (message != null) return message.toString();
      }
      return error.response?.statusMessage ??
          error.message ??
          'Please check your connection and try again.';
    }
    return error?.toString() ?? 'Something went wrong. Please try again.';
  }

  Future<void> _handleSignUp() async {
    if (!_formKey.currentState!.validate()) return;

    await ref
        .read(authStateProvider.notifier)
        .signUp(
          email: _emailController.text.trim(),
          password: _passwordController.text,
          name: _nameController.text.trim(),
          contactNumber: _contactNumberController.text.trim(),
          role: _selectedRole!,
          privacyConsentAccepted: _privacyConsentAccepted,
        );

    if (!mounted) return;

    final authState = ref.read(authStateProvider);
    if (authState.hasError) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            elevation: 0,
            behavior: SnackBarBehavior.floating,
            backgroundColor: Colors.transparent,
            content: AwesomeSnackbarContent(
              title: 'Sign Up Failed',
              message: _errorMessage(authState.error),
              contentType: ContentType.failure,
            ),
          ),
        );
      return;
    }

    context.go(
      Uri(
        path: AppRoutes.verifyEmail,
        queryParameters: {'email': _emailController.text.trim()},
      ).toString(),
    );
  }

  void _showPrivacyNotice() {
    final theme = Theme.of(context);

    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Privacy Notice'),
        content: SingleChildScrollView(
          child: Text(
            'eTODA collects your name, email address, contact number, and '
            'selected account type so we can create your account and operate '
            'TODA services. Driver and officer accounts may later collect '
            'membership, license, attendance, dues, and payment proof details. '
            'Your information is used only for eTODA operations and is handled '
            'in line with the Philippine Data Privacy Act of 2012 (RA 10173).',
            style: theme.textTheme.bodyMedium,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  Widget _buildRoleField(ThemeData theme, bool isLoading) {
    return FormField<String>(
      initialValue: _selectedRole,
      validator: (value) {
        if (value == null || value.isEmpty) {
          return 'Choose Passenger, Driver, or Officer';
        }
        return null;
      },
      builder: (field) {
        final hasError = field.hasError;

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'I am registering as',
              style: theme.textTheme.labelLarge?.copyWith(
                color: hasError ? theme.colorScheme.error : AppColors.black,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            ..._signupRoles.map((role) {
              final isSelected = field.value == role.name;
              return Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: InkWell(
                  borderRadius: BorderRadius.circular(8),
                  onTap: isLoading
                      ? null
                      : () {
                          setState(() => _selectedRole = role.name);
                          field.didChange(role.name);
                        },
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: isSelected
                            ? AppColors.black
                            : AppColors.fieldBorder,
                        width: isSelected ? 1.5 : 1,
                      ),
                      color: AppColors.white,
                      boxShadow: isSelected ? AppShadows.whiteCard : null,
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          isSelected
                              ? Icons.radio_button_checked
                              : Icons.radio_button_unchecked,
                          color: isSelected
                              ? AppColors.black
                              : AppColors.tertiary,
                        ),
                        const SizedBox(width: 4),
                        Icon(role.icon, size: 18, color: AppColors.tertiary),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                role.name,
                                style: theme.textTheme.bodyLarge?.copyWith(
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.black,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                role.description,
                                style: theme.textTheme.bodySmall?.copyWith(
                                  color: theme.colorScheme.onSurfaceVariant,
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }),
            if (hasError)
              Padding(
                padding: const EdgeInsets.only(top: 2),
                child: Text(
                  field.errorText!,
                  style: theme.textTheme.labelMedium?.copyWith(
                    color: theme.colorScheme.error,
                  ),
                ),
              ),
          ],
        );
      },
    );
  }

  Widget _buildPrivacyField(ThemeData theme, bool isLoading) {
    return FormField<bool>(
      initialValue: _privacyConsentAccepted,
      validator: (value) {
        if (value != true) {
          return 'You must accept the Privacy Notice to continue';
        }
        return null;
      },
      builder: (field) {
        final hasError = field.hasError;
        final value = field.value ?? false;

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CheckboxListTile(
              value: value,
              onChanged: isLoading
                  ? null
                  : (checked) {
                      final nextValue = checked ?? false;
                      setState(() => _privacyConsentAccepted = nextValue);
                      field.didChange(nextValue);
                    },
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: Text(
                'I have read and accept the Privacy Notice (RA 10173).',
                style: theme.textTheme.bodyMedium,
              ),
              subtitle: Align(
                alignment: Alignment.centerLeft,
                child: TextButton(
                  onPressed: _showPrivacyNotice,
                  style: TextButton.styleFrom(
                    padding: EdgeInsets.zero,
                    minimumSize: const Size(0, 36),
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  child: const Text('Read Privacy Notice'),
                ),
              ),
            ),
            if (hasError)
              Padding(
                padding: const EdgeInsets.only(left: 12),
                child: Text(
                  field.errorText!,
                  style: theme.textTheme.labelMedium?.copyWith(
                    color: theme.colorScheme.error,
                  ),
                ),
              ),
          ],
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authStateProvider);
    final isLoading = authState.isLoading;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Create Account')),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(AppSpacing.s20),
            child: AppCard(
              padding: const EdgeInsets.all(AppSpacing.s18),
              child: Form(
                key: _formKey,
                child: AutofillGroup(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Create your eTODA account',
                        style: theme.textTheme.headlineSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: AppColors.black,
                          height: 1.15,
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Register as a passenger, driver, or TODA officer',
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: AppColors.muted,
                          height: 1.45,
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 32),
                      AppTextField(
                        controller: _nameController,
                        textInputAction: TextInputAction.next,
                        autofillHints: const [AutofillHints.name],
                        labelText: 'Full name',
                        prefixIcon: const Icon(TablerIcons.user),
                        validator: (value) {
                          final trimmed = value?.trim() ?? '';
                          if (trimmed.isEmpty) return 'Full name is required';
                          if (trimmed.length > 120) {
                            return 'Full name is too long';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 12),
                      AppTextField(
                        controller: _emailController,
                        keyboardType: TextInputType.emailAddress,
                        textInputAction: TextInputAction.next,
                        autofillHints: const [AutofillHints.email],
                        labelText: 'Email',
                        prefixIcon: const Icon(TablerIcons.mail),
                        validator: (value) {
                          final trimmed = value?.trim() ?? '';
                          if (trimmed.isEmpty) return 'Email is required';
                          if (!trimmed.contains('@')) {
                            return 'Enter a valid email';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 12),
                      AppTextField(
                        controller: _contactNumberController,
                        keyboardType: TextInputType.phone,
                        textInputAction: TextInputAction.next,
                        autofillHints: const [AutofillHints.telephoneNumber],
                        labelText: 'Contact number',
                        hintText: '+63 917 123 4567',
                        prefixIcon: const Icon(TablerIcons.phone),
                        validator: (value) {
                          final trimmed = value?.trim() ?? '';
                          if (trimmed.isEmpty) {
                            return 'Contact number is required';
                          }
                          if (!RegExp(
                            _contactNumberPattern,
                          ).hasMatch(trimmed)) {
                            return 'Enter a valid contact number';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 12),
                      AppTextField(
                        controller: _passwordController,
                        obscureText: _obscurePassword,
                        textInputAction: TextInputAction.next,
                        autofillHints: const [AutofillHints.newPassword],
                        labelText: 'Password',
                        prefixIcon: const Icon(TablerIcons.lock),
                        suffixIcon: IconButton(
                          icon: Icon(
                            _obscurePassword
                                ? TablerIcons.eyeOff
                                : TablerIcons.eye,
                            color: AppColors.tertiary,
                            size: 18,
                          ),
                          onPressed: () {
                            setState(() {
                              _obscurePassword = !_obscurePassword;
                            });
                          },
                        ),
                        validator: (value) {
                          if (value == null || value.isEmpty) {
                            return 'Password is required';
                          }
                          if (value.length < 8) {
                            return 'Password must be at least 8 characters';
                          }
                          if (value.length > 128) {
                            return 'Password is too long';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 12),
                      AppTextField(
                        controller: _confirmPasswordController,
                        obscureText: _obscureConfirmPassword,
                        textInputAction: TextInputAction.done,
                        labelText: 'Confirm password',
                        prefixIcon: const Icon(TablerIcons.lock),
                        suffixIcon: IconButton(
                          icon: Icon(
                            _obscureConfirmPassword
                                ? TablerIcons.eyeOff
                                : TablerIcons.eye,
                            color: AppColors.tertiary,
                            size: 18,
                          ),
                          onPressed: () {
                            setState(() {
                              _obscureConfirmPassword =
                                  !_obscureConfirmPassword;
                            });
                          },
                        ),
                        validator: (value) {
                          if (value == null || value.isEmpty) {
                            return 'Please confirm your password';
                          }
                          if (value != _passwordController.text) {
                            return 'Passwords do not match';
                          }
                          return null;
                        },
                        onFieldSubmitted: (_) => _handleSignUp(),
                      ),
                      const SizedBox(height: 20),
                      _buildRoleField(theme, isLoading),
                      const SizedBox(height: 8),
                      _buildPrivacyField(theme, isLoading),
                      const SizedBox(height: 24),
                      AppButton(
                        onPressed: isLoading ? null : _handleSignUp,
                        isLoading: isLoading,
                        child: const Text('Create account'),
                      ),
                      const SizedBox(height: 20),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            'Already have an account?',
                            style: theme.textTheme.bodyLarge?.copyWith(
                              color: AppColors.muted,
                            ),
                          ),
                          AppTextButton(
                            onPressed: () => context.pop(),
                            child: const Text('Sign in'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
