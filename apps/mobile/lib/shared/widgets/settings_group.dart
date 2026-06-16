import 'package:flutter/material.dart';
import 'package:mobile/core/theme/app_styles.dart';
import 'package:mobile/shared/widgets/app_card.dart';

class SettingsGroup extends StatelessWidget {
  final List<Widget> children;
  final EdgeInsetsGeometry margin;

  const SettingsGroup({
    super.key,
    required this.children,
    this.margin = const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
  });

  @override
  Widget build(BuildContext context) {
    const divider = Divider(
      height: 1,
      thickness: 1,
      indent: AppSpacing.s16,
      endIndent: AppSpacing.s16,
      color: AppColors.progressTrack,
    );

    final groupedChildren = <Widget>[];
    for (int i = 0; i < children.length; i++) {
      groupedChildren.add(children[i]);
      if (i < children.length - 1) {
        groupedChildren.add(divider);
      }
    }

    return AppCard(
      margin: margin,
      padding: EdgeInsets.zero,
      borderRadius: AppRadii.cardRadius,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: groupedChildren,
      ),
    );
  }
}
