import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Reads authentication data saved by LoginScreen.
class AuthService {
  AuthService._();

  static const FlutterSecureStorage _storage = FlutterSecureStorage();

  static Future<String?> getToken() => _storage.read(key: 'token');
  static Future<String?> getRole() => _storage.read(key: 'role');
  static Future<String?> getName() => _storage.read(key: 'name');
  static Future<void> clearSession() => _storage.deleteAll();
}
