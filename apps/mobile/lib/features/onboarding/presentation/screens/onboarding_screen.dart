import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:introduction_screen/introduction_screen.dart';
import 'package:mobile/core/theme/app_styles.dart';
import 'package:mobile/features/onboarding/presentation/providers/onboarding_provider.dart';
import 'package:tabler_icons_plus/tabler_icons_plus.dart';

class OnboardingScreen extends ConsumerWidget {
  const OnboardingScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final colorScheme = theme.colorScheme;

    return IntroductionScreen(
      globalBackgroundColor: theme.scaffoldBackgroundColor,
      pages: [
        _buildPage(
          theme: theme,
          icon: TablerIcons.mapPin,
          title: 'Welcome to eTODA',
          body:
              'Book TODA rides, manage trips,\n'
              'and keep daily operations moving.',
        ),
        _buildPage(
          theme: theme,
          icon: TablerIcons.route,
          title: 'Fair Queue Dispatch',
          body:
              'Drivers see their turn clearly\n'
              'and passengers get accountable rides.',
        ),
        _buildPage(
          theme: theme,
          icon: TablerIcons.shield,
          title: 'Built for TODAs',
          body:
              'Passengers, drivers, and officers\n'
              'share one secure LGU-ready system.',
        ),
      ],
      showSkipButton: true,
      skip: Text(
        'Skip',
        style: TextStyle(
          color: colorScheme.onSurface.withValues(alpha: 0.6),
          fontWeight: FontWeight.w500,
          letterSpacing: 0.5,
        ),
      ),
      next: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: AppColors.white,
          border: Border.all(color: AppColors.fieldBorder),
          borderRadius: AppRadii.buttonRadius,
          boxShadow: AppShadows.whiteCard,
        ),
        child: const Icon(
          TablerIcons.arrowRight,
          color: AppColors.black,
          size: 18,
        ),
      ),
      done: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: BoxDecoration(
          color: AppColors.black,
          borderRadius: AppRadii.buttonRadius,
          boxShadow: AppShadows.blackButton,
        ),
        child: const Text(
          'Start',
          style: TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w600,
            letterSpacing: 0.5,
          ),
        ),
      ),
      onDone: () {
        ref.read(onboardingStateProvider.notifier).completeOnboarding();
      },
      onSkip: () {
        ref.read(onboardingStateProvider.notifier).completeOnboarding();
      },
      dotsDecorator: DotsDecorator(
        size: const Size.square(8),
        activeSize: const Size(24, 8),
        activeColor: colorScheme.primary,
        color: colorScheme.outlineVariant.withValues(alpha: 0.5),
        activeShape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
        ),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        spacing: const EdgeInsets.symmetric(horizontal: 4),
      ),
      isProgressTap: false,
      curve: Curves.easeOutCubic,
      scrollPhysics: const BouncingScrollPhysics(),
      controlsPadding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
    );
  }

  PageViewModel _buildPage({
    required ThemeData theme,
    required IconData icon,
    required String title,
    required String body,
  }) {
    return PageViewModel(
      titleWidget: Padding(
        padding: const EdgeInsets.only(top: 48),
        child: Text(
          title,
          textAlign: TextAlign.center,
          style: theme.textTheme.headlineLarge!.copyWith(
            fontWeight: FontWeight.w600,
            color: theme.colorScheme.onSurface.withValues(alpha: 0.9),
            height: 1.1,
          ),
        ),
      ),
      bodyWidget: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
        child: Text(
          body,
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyLarge!.copyWith(
            color: theme.colorScheme.onSurface.withValues(alpha: 0.6),
            height: 1.47,
          ),
        ),
      ),
      image: Center(
        child: Padding(
          padding: const EdgeInsets.only(top: 24),
          child: Container(
            width: 172,
            height: 172,
            decoration: BoxDecoration(
              color: AppColors.white,
              border: Border.all(color: AppColors.lightGray),
              borderRadius: AppRadii.cardRadius,
              boxShadow: AppShadows.whiteCard,
            ),
            child: Center(
              child: Container(
                width: 116,
                height: 116,
                decoration: BoxDecoration(
                  color: AppColors.black,
                  borderRadius: AppRadii.floatingCardRadius,
                ),
                child: Center(
                  child: Icon(icon, size: 42, color: AppColors.white),
                ),
              ),
            ),
          ),
        ),
      ),
      decoration: const PageDecoration(
        imagePadding: EdgeInsets.zero,
        bodyPadding: EdgeInsets.symmetric(horizontal: 8),
        titlePadding: EdgeInsets.only(bottom: 0),
        bodyAlignment: Alignment.center,
        imageAlignment: Alignment.center,
      ),
    );
  }
}
