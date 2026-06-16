import 'package:flutter/material.dart';
import '../../core/theme/app_styles.dart';
import 'package:tabler_icons_plus/tabler_icons_plus.dart';

class TaskTile extends StatelessWidget {
  final Key tileKey;
  final String title;
  final bool isCompleted;
  final ValueChanged<bool?> onToggle;
  final VoidCallback onDismissed;
  final Future<bool?> Function() confirmDismiss;

  const TaskTile({
    super.key,
    required this.tileKey,
    required this.title,
    required this.isCompleted,
    required this.onToggle,
    required this.onDismissed,
    required this.confirmDismiss,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Dismissible(
      key: tileKey,
      direction: DismissDirection.endToStart,
      background: Container(
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.only(right: AppSpacing.s24),
        color: AppColors.black,
        child: const Icon(TablerIcons.trash, color: AppColors.white),
      ),
      confirmDismiss: (_) => confirmDismiss(),
      onDismissed: (_) => onDismissed(),
      child: AnimatedOpacity(
        opacity: isCompleted ? 0.4 : 1.0,
        duration: AppMotion.durationFast,
        curve: AppMotion.enterCurve,
        child: AnimatedSlide(
          offset: isCompleted ? const Offset(0.01, 0) : Offset.zero,
          duration: AppMotion.durationFast,
          curve: AppMotion.enterCurve,
          child: Container(
            margin: const EdgeInsets.symmetric(
              horizontal: AppSpacing.s20,
              vertical: AppSpacing.s4,
            ),
            decoration: BoxDecoration(
              color: AppColors.white,
              border: Border.all(color: AppColors.lightGray),
              borderRadius: AppRadii.statRadius,
              boxShadow: AppShadows.whiteCard,
            ),
            child: ListTile(
              contentPadding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.s16,
                vertical: AppSpacing.s4,
              ),
              leading: Checkbox(
                value: isCompleted,
                onChanged: onToggle,
                activeColor: AppColors.black,
                shape: RoundedRectangleBorder(
                  borderRadius: AppRadii.iconRadius,
                ),
              ),
              title: AnimatedDefaultTextStyle(
                duration: AppMotion.durationFast,
                style: theme.textTheme.bodyMedium!.copyWith(
                  decoration: isCompleted ? TextDecoration.lineThrough : null,
                  color: isCompleted ? AppColors.muted : AppColors.black,
                  fontWeight: isCompleted ? FontWeight.w400 : FontWeight.w600,
                  height: 1.47,
                ),
                child: Text(title),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
