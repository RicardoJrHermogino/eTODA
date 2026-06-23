import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:mobile/core/theme/app_styles.dart';

/// Available color scheme choices for the app theme.
enum AppColorScheme { blue, green, purple, red, orange, indigo }

/// Builds the eTODA design-system theme.
///
/// The color-scheme parameter is retained for storage/backwards compatibility,
/// but the visual system is intentionally fixed to black/white/gray with one
/// golden-yellow accent.
class FlexThemeConfig {
  FlexThemeConfig._();

  static const ThemeMode defaultThemeMode = ThemeMode.light;
  static const AppColorScheme defaultColorScheme = AppColorScheme.blue;

  /// Builds a light [ThemeData] for the given colour scheme.
  static ThemeData light(AppColorScheme scheme) {
    return _buildTheme(Brightness.light);
  }

  /// Builds a dark [ThemeData] for the given colour scheme.
  static ThemeData dark(AppColorScheme scheme) {
    return _buildTheme(Brightness.light);
  }

  static ThemeData _buildTheme(Brightness brightness) {
    final pillShape = RoundedRectangleBorder(borderRadius: AppRadii.pillRadius);

    const colorScheme = ColorScheme(
      brightness: Brightness.light,
      primary: AppColors.accentYellow,
      onPrimary: AppColors.black,
      secondary: AppColors.black,
      onSecondary: AppColors.white,
      tertiary: AppColors.accentYellow,
      onTertiary: AppColors.black,
      error: Color(0xFFB42318),
      onError: AppColors.white,
      surface: AppColors.white,
      onSurface: AppColors.black,
      surfaceContainerLowest: AppColors.white,
      surfaceContainerLow: AppColors.white,
      surfaceContainer: AppColors.offWhite,
      surfaceContainerHigh: AppColors.offWhite,
      surfaceContainerHighest: AppColors.lightGray,
      outline: AppColors.fieldBorder,
      outlineVariant: AppColors.lightGray,
      shadow: AppColors.black,
    );

    final base = ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: AppColors.white,
      canvasColor: AppColors.white,
    );

    final jakarta = GoogleFonts.plusJakartaSansTextTheme(base.textTheme);

    return base.copyWith(
      textTheme: jakarta.apply(
        bodyColor: AppColors.black,
        displayColor: AppColors.black,
      ),
      primaryTextTheme: jakarta.apply(
        bodyColor: AppColors.black,
        displayColor: AppColors.black,
      ),
      appBarTheme: AppBarTheme(
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        backgroundColor: AppColors.white,
        foregroundColor: AppColors.black,
        titleTextStyle: GoogleFonts.plusJakartaSans(
          fontSize: 14,
          fontWeight: FontWeight.w700,
          color: AppColors.black,
        ),
      ),
      cardTheme: CardThemeData(
        color: AppColors.white,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.cardRadius,
          side: const BorderSide(color: AppColors.lightGray),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: AppColors.white,
        shape: RoundedRectangleBorder(borderRadius: AppRadii.cardRadius),
        titleTextStyle: GoogleFonts.plusJakartaSans(
          fontSize: 18,
          fontWeight: FontWeight.w600,
          color: AppColors.black,
        ),
        contentTextStyle: GoogleFonts.plusJakartaSans(
          fontSize: 13,
          fontWeight: FontWeight.w400,
          color: AppColors.tertiary,
          height: 1.45,
        ),
      ),
      dividerTheme: const DividerThemeData(
        color: AppColors.progressTrack,
        thickness: 1,
        space: 1,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.fieldFill,
        border: OutlineInputBorder(
          borderRadius: AppRadii.pillRadius,
          borderSide: const BorderSide(color: AppColors.fieldBorder),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: AppRadii.pillRadius,
          borderSide: const BorderSide(color: AppColors.fieldBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: AppRadii.pillRadius,
          borderSide: const BorderSide(color: AppColors.accentYellow),
        ),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.s16,
          vertical: AppSpacing.s14,
        ),
        isDense: true,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.black,
          foregroundColor: AppColors.white,
          disabledBackgroundColor: AppColors.black.withValues(alpha: 0.5),
          disabledForegroundColor: AppColors.white.withValues(alpha: 0.62),
          minimumSize: const Size(48, 48),
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s20),
          shape: pillShape,
          elevation: 0,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.black,
          foregroundColor: AppColors.white,
          minimumSize: const Size(48, 48),
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s20),
          shape: pillShape,
          elevation: 0,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.tertiary,
          minimumSize: const Size(48, 48),
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s20),
          side: const BorderSide(color: AppColors.fieldBorder),
          shape: pillShape,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: AppColors.tertiary,
          minimumSize: const Size(48, 48),
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16),
          shape: pillShape,
        ),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(
        color: AppColors.accentYellow,
        linearTrackColor: AppColors.progressTrack,
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: AppColors.accentYellow,
        foregroundColor: AppColors.black,
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: AppRadii.pillRadius),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: AppColors.offWhite,
        selectedColor: AppColors.black,
        disabledColor: AppColors.offWhite,
        side: const BorderSide(color: AppColors.fieldBorder),
        shape: RoundedRectangleBorder(borderRadius: AppRadii.pillRadius),
        labelStyle: GoogleFonts.plusJakartaSans(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: AppColors.tertiary,
        ),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? AppColors.accentYellow
              : null,
        ),
        checkColor: const WidgetStatePropertyAll(AppColors.black),
        side: const BorderSide(color: AppColors.fieldBorder),
        shape: RoundedRectangleBorder(borderRadius: AppRadii.iconRadius),
      ),
      radioTheme: const RadioThemeData(
        fillColor: WidgetStatePropertyAll(AppColors.accentYellow),
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? AppColors.black
              : AppColors.tertiary,
        ),
        trackColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? AppColors.accentYellow
              : AppColors.progressTrack,
        ),
      ),
    );
  }
}
