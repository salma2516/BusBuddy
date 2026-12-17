import 'package:flutter/foundation.dart';
import 'package:socket_io_client/socket_io_client.dart' as IO;

/// Authenticated Socket.IO client for Bus Buddy.
class SocketService {
  SocketService({required this.serverUrl});

  final String serverUrl;
  IO.Socket? _socket;

  bool get isConnected => _socket?.connected ?? false;

  void connect({
    required String token,
    required VoidCallback onConnected,
    required void Function(dynamic) onConnectionError,
    required void Function(dynamic) onLocationError,
  }) {
    disconnect();
    final client = IO.io(
      serverUrl,
      IO.OptionBuilder()
          .setTransports(['websocket'])
          .setAuth({'token': token})
          .disableAutoConnect()
          .enableReconnection()
          .build(),
    );
    _socket = client;
    client.onConnect((_) => onConnected());
    client.onConnectError(onConnectionError);
    client.on('location-update-error', onLocationError);
    client.connect();
  }

  void sendLocation({
    required int busId,
    required double latitude,
    required double longitude,
    required double speed,
  }) {
    final client = _socket;
    if (client == null || !client.connected) {
      throw StateError('Socket is not connected');
    }
    client.emit('bus-location-update', {
      'busId': busId,
      'latitude': latitude,
      'longitude': longitude,
      'speed': speed,
    });
  }

  void disconnect() {
    _socket?.dispose();
    _socket = null;
  }
}
