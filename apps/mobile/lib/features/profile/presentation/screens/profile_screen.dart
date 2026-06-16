import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/core/theme/app_styles.dart';
import 'package:mobile/core/widgets/tour_item.dart';
import 'package:mobile/features/auth/presentation/providers/auth_provider.dart';
import 'package:mobile/shared/widgets/app_card.dart';
import 'package:mobile/shared/widgets/section_header.dart';
import 'package:mobile/shared/widgets/settings_group.dart';
import 'package:tabler_icons_plus/tabler_icons_plus.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    final theme = Theme.of(context);
    final initial = (user?.name.isNotEmpty == true)
        ? user!.name[0].toUpperCase()
        : '?';

    return Scaffold(
      appBar: AppBar(
        title: TourItem(
          tabIndex: 2,
          order: 0,
          title: 'Your Profile',
          description: 'View and manage your account details here.',
          child: const Text('Profile'),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.s16),
        children: [
          TourItem(
            tabIndex: 2,
            order: 1,
            title: 'Profile Picture',
            description:
                'Your avatar is generated from your name initial. Tap to customize in a future update.',
            child: AppCard(
              margin: const EdgeInsets.symmetric(horizontal: AppSpacing.s20),
              padding: const EdgeInsets.all(AppSpacing.s18),
              child: Row(
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(
                      color: AppColors.black,
                      borderRadius: AppRadii.avatarRadius,
                      image: user?.image != null
                          ? DecorationImage(
                              image: NetworkImage(user!.image!),
                              fit: BoxFit.cover,
                            )
                          : null,
                    ),
                    child: user?.image == null
                        ? Center(
                            child: Text(
                              initial,
                              style: theme.textTheme.headlineSmall?.copyWith(
                                color: AppColors.white,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          )
                        : null,
                  ),
                  const SizedBox(width: AppSpacing.s16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.name ?? 'Unknown',
                          style: theme.textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w700,
                            color: AppColors.black,
                            height: 1.1,
                          ),
                        ),
                        const SizedBox(height: AppSpacing.s4),
                        Text(
                          user?.email ?? '',
                          style: theme.textTheme.bodyMedium?.copyWith(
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
          ),
          const SizedBox(height: AppSpacing.s16),
          TourItem(
            tabIndex: 2,
            order: 2,
            title: 'Account Details',
            description: 'View your account information at a glance.',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SectionHeader(title: 'Account Information'),
                SettingsGroup(
                  margin: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.s20,
                    vertical: AppSpacing.s8,
                  ),
                  children: [
                    _ProfileTile(
                      icon: TablerIcons.idBadge,
                      title: 'User ID',
                      subtitle: user?.id ?? '--',
                      monospace: true,
                    ),
                    _ProfileTile(
                      icon: TablerIcons.mail,
                      title: 'Email',
                      subtitle: user?.email ?? '--',
                      trailing: _StatusBadge(
                        label: user?.emailVerified == true
                            ? 'Verified'
                            : 'Unverified',
                        active: user?.emailVerified == true,
                      ),
                    ),
                    _ProfileTile(
                      icon: TablerIcons.calendar,
                      title: 'Member Since',
                      subtitle: user?.createdAt != null
                          ? _formatDate(user!.createdAt!)
                          : '--',
                    ),
                    if (user?.updatedAt != null)
                      _ProfileTile(
                        icon: TablerIcons.refresh,
                        title: 'Last Updated',
                        subtitle: _formatDate(user!.updatedAt!),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  String _formatDate(DateTime date) {
    return '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
  }
}

class _ProfileTile extends StatelessWidget {
  const _ProfileTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    this.trailing,
    this.monospace = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final Widget? trailing;
  final bool monospace;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return ListTile(
      contentPadding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.s16,
        vertical: AppSpacing.s4,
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
          color: AppColors.black,
          fontWeight: FontWeight.w600,
        ),
      ),
      subtitle: Text(
        subtitle,
        style: theme.textTheme.bodySmall?.copyWith(
          color: AppColors.muted,
          fontFamily: monospace ? 'monospace' : null,
        ),
      ),
      trailing: trailing,
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.label, required this.active});

  final String label;
  final bool active;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: active ? AppColors.black : AppColors.offWhite,
        border: active ? null : Border.all(color: AppColors.fieldBorder),
        borderRadius: AppRadii.pillRadius,
      ),
      child: Text(
        label,
        style: Theme.of(context).textTheme.labelSmall?.copyWith(
          color: active ? AppColors.white : AppColors.muted,
          fontSize: 11,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
