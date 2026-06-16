import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/core/theme/app_styles.dart';
import 'package:mobile/core/widgets/tour_item.dart';
import 'package:mobile/features/auth/presentation/providers/auth_provider.dart';
import 'package:mobile/shared/widgets/app_card.dart';
import 'package:tabler_icons_plus/tabler_icons_plus.dart';

class DashboardTab extends ConsumerWidget {
  const DashboardTab({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: TourItem(
          tabIndex: 0,
          order: 0,
          title: 'Welcome!',
          description:
              'This is your personalized dashboard with a greeting and account overview.',
          child: const Text('eTODA'),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.s20),
          children: [
            AppCard(
              variant: AppCardVariant.black,
              padding: const EdgeInsets.all(AppSpacing.s18),
              child: Row(
                children: [
                  Container(
                    width: 48,
                    height: 48,
                    decoration: BoxDecoration(
                      color: AppColors.white.withValues(alpha: 0.06),
                      border: Border.all(
                        color: AppColors.white.withValues(alpha: 0.08),
                      ),
                      borderRadius: AppRadii.avatarRadius,
                    ),
                    child: const Icon(
                      TablerIcons.motorbike,
                      size: 22,
                      color: AppColors.white,
                    ),
                  ),
                  const SizedBox(width: AppSpacing.s14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Hello, ${user?.name ?? 'there'}',
                          style: theme.textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                            color: AppColors.white,
                            height: 1.15,
                          ),
                        ),
                        const SizedBox(height: AppSpacing.s4),
                        Text(
                          'Your eTODA account is ready for fair queue-based rides.',
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: AppColors.muted,
                            height: 1.4,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.s14),
            Row(
              children: [
                Expanded(
                  child: _DashboardStatCard(
                    icon: TablerIcons.mail,
                    label: 'EMAIL',
                    value: user?.emailVerified == true ? 'Verified' : 'Pending',
                  ),
                ),
                const SizedBox(width: AppSpacing.s10),
                Expanded(
                  child: _DashboardStatCard(
                    icon: TablerIcons.calendar,
                    label: 'MEMBER SINCE',
                    value: user?.createdAt != null
                        ? _shortDate(user!.createdAt!)
                        : 'New',
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.s14),
            TourItem(
              tabIndex: 0,
              order: 1,
              title: 'Your Email',
              description: 'View your registered email address here.',
              child: _InfoTile(
                icon: TablerIcons.mail,
                title: 'Email',
                value: user?.email ?? '--',
              ),
            ),
            const SizedBox(height: AppSpacing.s12),
            TourItem(
              tabIndex: 0,
              order: 2,
              title: 'Member Since',
              description: 'See when you joined the platform.',
              child: _InfoTile(
                icon: TablerIcons.calendar,
                title: 'Member Since',
                value: user?.createdAt != null
                    ? _formatDate(user!.createdAt!)
                    : '--',
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _formatDate(DateTime date) {
    return '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
  }

  String _shortDate(DateTime date) {
    return '${date.month.toString().padLeft(2, '0')}/${date.day.toString().padLeft(2, '0')}';
  }
}

class _DashboardStatCard extends StatelessWidget {
  const _DashboardStatCard({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return AppCard(
      borderRadius: AppRadii.statRadius,
      padding: const EdgeInsets.all(AppSpacing.s14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: AppColors.offWhite,
              borderRadius: AppRadii.iconRadius,
            ),
            child: Icon(icon, size: 18, color: AppColors.tertiary),
          ),
          const SizedBox(height: AppSpacing.s12),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.titleMedium?.copyWith(
              color: AppColors.black,
              fontSize: 21,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppSpacing.s2),
          Text(
            label,
            style: theme.textTheme.labelSmall?.copyWith(
              color: AppColors.muted,
              fontSize: 10,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.6,
            ),
          ),
        ],
      ),
    );
  }
}

class _InfoTile extends StatelessWidget {
  const _InfoTile({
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

    return AppCard(
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.s16,
          vertical: AppSpacing.s8,
        ),
        leading: Container(
          width: 32,
          height: 32,
          decoration: BoxDecoration(
            color: AppColors.offWhite,
            borderRadius: AppRadii.iconRadius,
          ),
          child: Icon(icon, size: 18, color: AppColors.tertiary),
        ),
        title: Text(
          title,
          style: theme.textTheme.bodyMedium?.copyWith(
            fontWeight: FontWeight.w600,
            color: AppColors.black,
          ),
        ),
        subtitle: Text(
          value,
          style: theme.textTheme.bodyMedium?.copyWith(color: AppColors.muted),
        ),
      ),
    );
  }
}
