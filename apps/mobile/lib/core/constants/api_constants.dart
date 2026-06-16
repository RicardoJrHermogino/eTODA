import 'package:flutter_dotenv/flutter_dotenv.dart';

class ApiConstants {
  ApiConstants._();

  static String get baseUrl =>
      dotenv.env['API_BASE_URL'] ?? 'http://10.0.2.2:3000/api';
  static String get apiVersion => dotenv.env['API_VERSION'] ?? 'v1';
  static String get versionedUrl => '$baseUrl/$apiVersion';

  // Auth endpoints (Better Auth - no envelope)
  static String get signIn => '$versionedUrl/auth/sign-in/email';
  static String get signUp => '$versionedUrl/auth/sign-up/email';
  static String get signOut => '$versionedUrl/auth/sign-out';
  static String get getSession => '$versionedUrl/auth/get-session';
  static String get sendVerificationEmail =>
      '$versionedUrl/auth/send-verification-email';
  static String get requestPasswordReset =>
      '$versionedUrl/auth/request-password-reset';

  // Browser-facing web app URL for email callbacks generated from mobile.
  static String get appUrl => (dotenv.env['APP_URL'] ?? 'http://localhost:3001')
      .replaceAll(RegExp(r'/$'), '');
  static String get loginVerifiedCallback => '$appUrl/login?verified=true';
  static String get resetPasswordCallback => '$appUrl/reset-password';

  // Todo endpoints (NestJS - oRPC)
  static String get todos => '$versionedUrl/example/todos';
  static String todoById(int id) => '$versionedUrl/example/todos/$id';
}
