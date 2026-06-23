import 'package:flutter/material.dart';

class AppColors {
  AppColors._();

  static const black = Color(0xFF1A1A1A);
  static const white = Color(0xFFFFFFFF);
  static const offWhite = Color(0xFFF8F7F2);
  static const lightGray = Color(0xFFE9E8E2);
  static const fieldBorder = Color(0xFFE0DED7);
  static const fieldFill = Color(0xFFF7F7F7);
  static const progressTrack = Color(0xFFF0EEE8);
  static const muted = Color(0xFF918F88);
  static const tertiary = Color(0xFF5F5D56);
  static const accentYellow = Color(0xFFF6C62D);
  static const accentYellowInk = Color(0xFF6F5600);
  static const accentYellowShadow = Color(0xFFC28D00);

  // Backwards-compatible aliases for older widgets and stored theme names.
  static const accentBlue = accentYellow;
  static const accentBlueShadow = accentYellowShadow;
}

class AppSpacing {
  AppSpacing._();
  static const double s2 = 2.0;
  static const double s4 = 4.0;
  static const double s8 = 8.0;
  static const double s10 = 10.0;
  static const double s12 = 12.0;
  static const double s14 = 14.0;
  static const double s16 = 16.0;
  static const double s18 = 18.0;
  static const double s20 = 20.0;
  static const double s24 = 24.0;
  static const double s32 = 32.0;
  static const double s48 = 48.0;
}

class AppRadii {
  AppRadii._();
  static const double circle = 999.0;
  static const double icon = 10.0;
  static const double avatar = 11.0;
  static const double input = circle;
  static const double button = circle;
  static const double tabContainer = 14.0;
  static const double stat = 16.0;
  static const double floatingCard = 18.0;
  static const double card = 20.0;
  static const double section = 24.0;

  static final BorderRadius iconRadius = BorderRadius.circular(icon);
  static final BorderRadius avatarRadius = BorderRadius.circular(avatar);
  static final BorderRadius inputRadius = BorderRadius.circular(input);
  static final BorderRadius buttonRadius = BorderRadius.circular(button);
  static final BorderRadius tabContainerRadius = BorderRadius.circular(
    tabContainer,
  );
  static final BorderRadius statRadius = BorderRadius.circular(stat);
  static final BorderRadius floatingCardRadius = BorderRadius.circular(
    floatingCard,
  );
  static final BorderRadius cardRadius = BorderRadius.circular(card);
  static final BorderRadius sectionRadius = BorderRadius.circular(section);
  static final BorderRadius pillRadius = BorderRadius.circular(circle);

  // Backwards-compatible aliases for older widgets.
  static final BorderRadius smallRadius = buttonRadius;
  static final BorderRadius mediumRadius = cardRadius;
}

class AppShadows {
  AppShadows._();

  static const whiteCard = [
    BoxShadow(
      offset: Offset(0, 1),
      blurRadius: 0,
      spreadRadius: 0,
      color: Color(0xFFE5E5E5),
    ),
    BoxShadow(
      offset: Offset(0, 4),
      blurRadius: 16,
      spreadRadius: 0,
      color: Color(0x0F000000),
    ),
    BoxShadow(
      offset: Offset(0, 1),
      blurRadius: 3,
      spreadRadius: 0,
      color: Color(0x0A000000),
    ),
  ];

  static const blackCard = [
    BoxShadow(offset: Offset(0, 1), blurRadius: 0, color: Color(0xFF000000)),
    BoxShadow(offset: Offset(0, 4), blurRadius: 20, color: Color(0x4D000000)),
    BoxShadow(offset: Offset(0, 2), blurRadius: 4, color: Color(0x33000000)),
  ];

  static const blackButton = [
    BoxShadow(offset: Offset(0, 1), blurRadius: 0, color: Color(0xFF000000)),
    BoxShadow(offset: Offset(0, 3), blurRadius: 10, color: Color(0x33000000)),
  ];

  static const yellowButton = [
    BoxShadow(
      offset: Offset(0, 1),
      blurRadius: 0,
      color: AppColors.accentYellowShadow,
    ),
    BoxShadow(offset: Offset(0, 3), blurRadius: 10, color: Color(0x4DF6C62D)),
  ];

  // Backwards-compatible alias for older button variants.
  static const blueButton = yellowButton;

  static List<BoxShadow> subtle(ColorScheme colorScheme) => whiteCard;
}

class AppMotion {
  AppMotion._();
  static const Duration durationFast = Duration(milliseconds: 200);
  static const Duration durationStandard = Duration(milliseconds: 300);
  static const Curve enterCurve = Curves.easeOutCubic;
  static const Curve transitionCurve = Curves.easeInOutQuart;
}
