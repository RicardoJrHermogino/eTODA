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
          visual: const _RideBookingVisual(),
          title: 'Book TODA rides faster',
          body:
              'Choose your TODA, set pickup and destination, and see the fare '
              'estimate before you confirm.',
        ),
        _buildPage(
          theme: theme,
          visual: const _QueueDispatchVisual(),
          title: 'Fair queue dispatch',
          body:
              'Requests move through online drivers in order, with passes and '
              'timeouts recorded clearly.',
        ),
        _buildPage(
          theme: theme,
          visual: const _TrustedOpsVisual(),
          title: 'Built for local operations',
          body:
              'Passengers, drivers, officers, and admins share verified '
              'records in one LGU-ready system.',
        ),
      ],
      showSkipButton: true,
      skip: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
        decoration: BoxDecoration(
          color: AppColors.white,
          border: Border.all(color: AppColors.fieldBorder),
          borderRadius: AppRadii.pillRadius,
          boxShadow: AppShadows.whiteCard,
        ),
        child: Text(
          'Skip',
          style: TextStyle(
            color: colorScheme.onSurface.withValues(alpha: 0.74),
            fontWeight: FontWeight.w500,
            letterSpacing: 0.2,
          ),
        ),
      ),
      next: Container(
        width: 48,
        height: 48,
        decoration: BoxDecoration(
          color: AppColors.white,
          border: Border.all(color: AppColors.accentYellow, width: 2),
          shape: BoxShape.circle,
          boxShadow: AppShadows.whiteCard,
        ),
        child: Center(
          child: Container(
            width: 36,
            height: 36,
            decoration: const BoxDecoration(
              color: AppColors.accentYellow,
              shape: BoxShape.circle,
            ),
            child: const Icon(
              TablerIcons.arrowRight,
              color: AppColors.black,
              size: 18,
            ),
          ),
        ),
      ),
      done: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: BoxDecoration(
          color: AppColors.accentYellow,
          borderRadius: AppRadii.pillRadius,
          boxShadow: AppShadows.yellowButton,
        ),
        child: const Text(
          'Start',
          style: TextStyle(
            color: AppColors.black,
            fontWeight: FontWeight.w600,
            letterSpacing: 0.2,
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
        size: const Size.square(6),
        activeSize: const Size.square(7),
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
    required Widget visual,
    required String title,
    required String body,
  }) {
    return PageViewModel(
      titleWidget: Container(
        width: double.infinity,
        padding: const EdgeInsets.fromLTRB(28, 24, 28, 0),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 310),
          child: Text(
            title,
            textAlign: TextAlign.left,
            style: theme.textTheme.headlineSmall!.copyWith(
              fontSize: 25,
              fontWeight: FontWeight.w700,
              color: AppColors.black,
              height: 1.12,
            ),
          ),
        ),
      ),
      bodyWidget: Container(
        width: double.infinity,
        padding: const EdgeInsets.fromLTRB(28, 10, 28, 12),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 310),
          child: Text(
            body,
            textAlign: TextAlign.left,
            style: theme.textTheme.bodyMedium!.copyWith(
              color: AppColors.tertiary,
              height: 1.45,
            ),
          ),
        ),
      ),
      image: Padding(padding: const EdgeInsets.only(top: 28), child: visual),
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

class _SceneFrame extends StatelessWidget {
  const _SceneFrame({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: 276,
        height: 286,
        decoration: BoxDecoration(
          color: AppColors.white,
          border: Border.all(color: AppColors.lightGray),
          borderRadius: AppRadii.sectionRadius,
          boxShadow: AppShadows.whiteCard,
        ),
        child: ClipRRect(
          borderRadius: AppRadii.sectionRadius,
          child: Stack(
            children: [
              Positioned(
                top: 22,
                right: 24,
                child: _AccentDot(size: 54, icon: TablerIcons.motorbike),
              ),
              Positioned(left: -18, bottom: 42, child: _SoftCircle(size: 78)),
              Positioned(
                right: -24,
                bottom: -20,
                child: _SoftCircle(size: 114),
              ),
              child,
            ],
          ),
        ),
      ),
    );
  }
}

class _RideBookingVisual extends StatelessWidget {
  const _RideBookingVisual();

  @override
  Widget build(BuildContext context) {
    return _SceneFrame(
      child: Stack(
        children: const [
          Positioned(
            top: 26,
            left: 26,
            child: _DarkBadge(icon: TablerIcons.mapPin),
          ),
          Positioned(top: 94, left: 34, right: 34, child: _RouteCard()),
          Positioned(
            left: 56,
            bottom: 30,
            child: _InfoPill(icon: TablerIcons.route, label: 'Fare ready'),
          ),
        ],
      ),
    );
  }
}

class _QueueDispatchVisual extends StatelessWidget {
  const _QueueDispatchVisual();

  @override
  Widget build(BuildContext context) {
    return _SceneFrame(
      child: Stack(
        children: const [
          Positioned(
            top: 26,
            left: 26,
            child: _DarkBadge(icon: TablerIcons.route),
          ),
          Positioned(top: 82, left: 38, right: 38, child: _QueueCard()),
          Positioned(
            right: 42,
            bottom: 30,
            child: _InfoPill(icon: TablerIcons.refresh, label: '60 sec'),
          ),
        ],
      ),
    );
  }
}

class _TrustedOpsVisual extends StatelessWidget {
  const _TrustedOpsVisual();

  @override
  Widget build(BuildContext context) {
    return _SceneFrame(
      child: Stack(
        children: const [
          Positioned(
            top: 26,
            left: 26,
            child: _DarkBadge(icon: TablerIcons.shield),
          ),
          Positioned(top: 88, left: 38, right: 38, child: _OperationsCard()),
          Positioned(
            left: 48,
            bottom: 30,
            child: _InfoPill(
              icon: TablerIcons.checklist,
              label: 'Records synced',
            ),
          ),
        ],
      ),
    );
  }
}

class _RouteCard extends StatelessWidget {
  const _RouteCard();

  @override
  Widget build(BuildContext context) {
    return _MiniCard(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: const [
          _RouteLine(
            icon: TablerIcons.mapPin,
            title: 'Pickup',
            value: 'Terminal',
          ),
          SizedBox(height: AppSpacing.s10),
          _RouteLine(
            icon: TablerIcons.motorbike,
            title: 'Drop-off',
            value: 'Barangay Hall',
          ),
          SizedBox(height: AppSpacing.s14),
          _YellowStrip(label: 'Estimated fare before booking'),
        ],
      ),
    );
  }
}

class _QueueCard extends StatelessWidget {
  const _QueueCard();

  @override
  Widget build(BuildContext context) {
    return _MiniCard(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: const [
          _QueueRow(position: '01', name: 'Driver next', isActive: true),
          SizedBox(height: AppSpacing.s8),
          _QueueRow(position: '02', name: 'Waiting turn'),
          SizedBox(height: AppSpacing.s8),
          _QueueRow(position: '03', name: 'On standby'),
        ],
      ),
    );
  }
}

class _OperationsCard extends StatelessWidget {
  const _OperationsCard();

  @override
  Widget build(BuildContext context) {
    return _MiniCard(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: const [
          _RoleRow(icon: TablerIcons.user, label: 'Driver'),
          SizedBox(height: AppSpacing.s8),
          _RoleRow(icon: TablerIcons.shield, label: 'Officer'),
          SizedBox(height: AppSpacing.s8),
          _RoleRow(icon: TablerIcons.checklist, label: 'LGU admin'),
          SizedBox(height: AppSpacing.s14),
          _YellowStrip(label: 'Attendance, dues, and reports'),
        ],
      ),
    );
  }
}

class _MiniCard extends StatelessWidget {
  const _MiniCard({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.s14),
      decoration: BoxDecoration(
        color: AppColors.white,
        border: Border.all(color: AppColors.lightGray),
        borderRadius: AppRadii.floatingCardRadius,
        boxShadow: AppShadows.whiteCard,
      ),
      child: child,
    );
  }
}

class _RouteLine extends StatelessWidget {
  const _RouteLine({
    required this.icon,
    required this.title,
    required this.value,
  });

  final IconData icon;
  final String title;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Row(
      children: [
        _SmallIconBox(icon: icon),
        const SizedBox(width: AppSpacing.s10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: theme.textTheme.labelSmall?.copyWith(
                  color: AppColors.muted,
                  fontWeight: FontWeight.w700,
                ),
              ),
              Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: AppColors.black,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _QueueRow extends StatelessWidget {
  const _QueueRow({
    required this.position,
    required this.name,
    this.isActive = false,
  });

  final String position;
  final String name;
  final bool isActive;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.s10,
        vertical: AppSpacing.s8,
      ),
      decoration: BoxDecoration(
        color: isActive ? AppColors.accentYellow : AppColors.offWhite,
        borderRadius: AppRadii.inputRadius,
        border: Border.all(
          color: isActive
              ? AppColors.accentYellowShadow
              : AppColors.fieldBorder,
        ),
      ),
      child: Row(
        children: [
          Text(
            position,
            style: theme.textTheme.labelMedium?.copyWith(
              color: AppColors.black,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(width: AppSpacing.s10),
          Expanded(
            child: Text(
              name,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.bodySmall?.copyWith(
                color: isActive ? AppColors.black : AppColors.tertiary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _RoleRow extends StatelessWidget {
  const _RoleRow({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Row(
      children: [
        _SmallIconBox(icon: icon),
        const SizedBox(width: AppSpacing.s10),
        Expanded(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: AppColors.black,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        const Icon(
          TablerIcons.circleCheck,
          color: AppColors.accentYellowInk,
          size: 18,
        ),
      ],
    );
  }
}

class _YellowStrip extends StatelessWidget {
  const _YellowStrip({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.s12,
        vertical: AppSpacing.s8,
      ),
      decoration: BoxDecoration(
        color: AppColors.accentYellow,
        borderRadius: AppRadii.pillRadius,
      ),
      child: Text(
        label,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        textAlign: TextAlign.center,
        style: theme.textTheme.labelSmall?.copyWith(
          color: AppColors.black,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}

class _InfoPill extends StatelessWidget {
  const _InfoPill({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.s12,
        vertical: AppSpacing.s8,
      ),
      decoration: BoxDecoration(
        color: AppColors.black,
        borderRadius: AppRadii.pillRadius,
        boxShadow: AppShadows.blackButton,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 15, color: AppColors.accentYellow),
          const SizedBox(width: AppSpacing.s8),
          Text(
            label,
            style: theme.textTheme.labelSmall?.copyWith(
              color: AppColors.white,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _DarkBadge extends StatelessWidget {
  const _DarkBadge({required this.icon});

  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 54,
      height: 54,
      decoration: const BoxDecoration(
        color: AppColors.black,
        shape: BoxShape.circle,
        boxShadow: AppShadows.blackButton,
      ),
      child: Icon(icon, color: AppColors.white, size: 24),
    );
  }
}

class _AccentDot extends StatelessWidget {
  const _AccentDot({required this.size, required this.icon});

  final double size;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: AppColors.accentYellow,
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.accentYellowShadow),
      ),
      child: Icon(icon, color: AppColors.black, size: 22),
    );
  }
}

class _SoftCircle extends StatelessWidget {
  const _SoftCircle({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: AppColors.progressTrack.withValues(alpha: 0.72),
        shape: BoxShape.circle,
      ),
    );
  }
}

class _SmallIconBox extends StatelessWidget {
  const _SmallIconBox({required this.icon});

  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 32,
      height: 32,
      decoration: BoxDecoration(
        color: AppColors.offWhite,
        borderRadius: AppRadii.iconRadius,
        border: Border.all(color: AppColors.fieldBorder),
      ),
      child: Icon(icon, color: AppColors.tertiary, size: 17),
    );
  }
}
