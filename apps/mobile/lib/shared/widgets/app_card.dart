import 'package:flutter/material.dart';
import '../../core/theme/app_styles.dart';

enum AppCardVariant { white, black, surface }

class AppCard extends StatefulWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry margin;
  final AppCardVariant variant;
  final BorderRadius? borderRadius;

  const AppCard({
    super.key,
    required this.child,
    this.padding = EdgeInsets.zero,
    this.onTap,
    this.margin = EdgeInsets.zero,
    this.variant = AppCardVariant.white,
    this.borderRadius,
  });

  @override
  State<AppCard> createState() => _AppCardState();
}

class _AppCardState extends State<AppCard> {
  bool _isPressed = false;

  void _handleTapDown(TapDownDetails details) {
    if (widget.onTap != null) setState(() => _isPressed = true);
  }

  void _handleTapUp(TapUpDetails details) {
    if (widget.onTap != null) setState(() => _isPressed = false);
  }

  void _handleTapCancel() {
    if (widget.onTap != null) setState(() => _isPressed = false);
  }

  @override
  Widget build(BuildContext context) {
    final isTappable = widget.onTap != null;
    final radius =
        widget.borderRadius ??
        switch (widget.variant) {
          AppCardVariant.surface => AppRadii.sectionRadius,
          AppCardVariant.black || AppCardVariant.white => AppRadii.cardRadius,
        };

    final color = switch (widget.variant) {
      AppCardVariant.white => AppColors.white,
      AppCardVariant.black => AppColors.black,
      AppCardVariant.surface => AppColors.offWhite,
    };
    final border = switch (widget.variant) {
      AppCardVariant.white => Border.all(color: AppColors.lightGray),
      AppCardVariant.black => Border.all(color: Colors.black),
      AppCardVariant.surface => null,
    };
    final shadow = switch (widget.variant) {
      AppCardVariant.white => AppShadows.whiteCard,
      AppCardVariant.black => AppShadows.blackCard,
      AppCardVariant.surface => <BoxShadow>[],
    };

    Widget content = AnimatedContainer(
      duration: AppMotion.durationFast,
      curve: AppMotion.enterCurve,
      margin: widget.margin,
      decoration: BoxDecoration(
        color: color,
        border: border,
        borderRadius: radius,
        boxShadow: _isPressed ? [] : shadow,
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: Padding(padding: widget.padding, child: widget.child),
      ),
    );

    if (isTappable) {
      return GestureDetector(
        onTapDown: _handleTapDown,
        onTapUp: _handleTapUp,
        onTapCancel: _handleTapCancel,
        onTap: widget.onTap,
        child: content,
      );
    }

    return content;
  }
}
