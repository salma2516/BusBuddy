import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:geolocator/geolocator.dart';

import '../services/auth_service.dart';
import '../services/location_service.dart';
import '../services/socket_service.dart';
import 'live_tracking_screen.dart';

class DriverDashboard extends StatefulWidget {
  const DriverDashboard({super.key});

  @override
  State<DriverDashboard> createState() => _DriverDashboardState();
}

class _DriverDashboardState extends State<DriverDashboard> {
  static const String serverUrl = 'http://10.131.101.232:5000';

  final LocationService _locationService = LocationService();
  late final SocketService _socketService =
      SocketService(serverUrl: serverUrl);

  Timer? _timer;
  Position? _currentPosition;
  List<Map<String, dynamic>> _assignedBuses = [];
  int? _selectedBusId;
  bool _isLoading = true;
  bool _isConnecting = true;
  bool _isSharing = false;

  Map<String, dynamic>? get _selectedBus {\n    for (final bus in _assignedBuses) {\n      if (int.tryParse(bus['id'].toString()) == _selectedBusId) return bus;\n    }\n    return null;\n  }\n\n  @override\n  void initState() {
    super.initState();
    _initializeDriver();
  }

  Future<void> _initializeDriver() async {
    await _loadAssignedBuses();
    await _connectSocket();
  }

  Future<void> _loadAssignedBuses() async {
    try {
      final token = await AuthService.getToken();
      if (token == null || token.isEmpty) {
        _showMessage('Login session missing. Please log in again.');
        return;
      }

      final response = await http.get(
        Uri.parse('$serverUrl/api/buses/assigned'),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode != 200) {
        final body = jsonDecode(response.body);
        _showMessage(body['message']?.toString() ??
            'Unable to load your assigned buses.');
        return;
      }

      final body = jsonDecode(response.body);
      final buses = (body['buses'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .toList();

      if (!mounted) return;
      setState(() {
        _assignedBuses = buses;
        _selectedBusId = buses.isNotEmpty
            ? int.tryParse(buses.first['id'].toString())
            : null;
      });

      if (buses.isEmpty) {
        _showMessage('No active bus is assigned to your account.');
      }
    } catch (error) {
      debugPrint('Assigned bus loading error: $error');
      _showMessage('Could not connect to the BusBuddy server.');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _connectSocket() async {
    try {
      final token = await AuthService.getToken();
      if (token == null || token.isEmpty) {
        if (mounted) setState(() => _isConnecting = false);
        return;
      }

      _socketService.connect(
        token: token,
        onConnected: () {
          if (mounted) setState(() => _isConnecting = false);
        },
        onConnectionError: (error) {
          debugPrint('Socket connection error: $error');
          if (mounted) {
            setState(() => _isConnecting = false);
            _showMessage('Secure live connection failed. Check server and login.');
          }
        },
        onLocationError: (data) {
          final message = data is Map
              ? data['message']?.toString() ?? 'Location update rejected.'
              : 'Location update rejected.';
          _showMessage(message);
        },
      );
    } catch (error) {
      debugPrint('Socket setup error: $error');
      if (mounted) setState(() => _isConnecting = false);
    }
  }

  Future<void> _startSharing() async {
    if (_isSharing || _selectedBusId == null) return;

    final allowed = await _locationService.ensurePermission();
    if (!allowed) {
      _showMessage('Enable GPS and grant location permission to continue.');
      return;
    }

    if (!_socketService.isConnected) {
      _showMessage('Secure location connection is not ready. Please retry.');
      return;
    }

    setState(() => _isSharing = true);
    await _sendLocation();
    _timer = Timer.periodic(
      const Duration(seconds: 5),
      (_) => _sendLocation(),
    );
  }

  Future<void> _sendLocation() async {
    try {
      final busId = _selectedBusId;
      if (busId == null) return;

      final position = await _locationService.getCurrentPosition();
      _currentPosition = position;

      _socketService.sendLocation(
        busId: busId,
        latitude: position.latitude,
        longitude: position.longitude,
        speed: position.speed < 0 ? 0 : position.speed,
      );

      if (mounted) setState(() {});
    } catch (error) {
      debugPrint('GPS update error: $error');
      if (mounted) _showMessage('Unable to obtain or send GPS location.');
    }
  }

  void _stopSharing() {
    _timer?.cancel();
    _timer = null;
    if (mounted) setState(() => _isSharing = false);
  }

  void _showMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message)),
    );
  }

  void _openBusTracking() {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => const LiveTrackingScreen()),
    );
  }

  @override
  void dispose() {
    _timer?.cancel();
    _socketService.disconnect();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final selectedBus = _assignedBuses.where(
      (bus) => int.tryParse(bus['id'].toString()) == _selectedBusId,
    ).firstOrNull;

    return Scaffold(
      backgroundColor: Colors.grey.shade100,
      appBar: AppBar(
        title: const Text('Driver Dashboard'),
        backgroundColor: Colors.deepPurple,
        foregroundColor: Colors.white,
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [Colors.deepPurple, Colors.purple],
                      ),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'BusBuddy Driver',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 24,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          selectedBus == null
                              ? 'No assigned bus'
                              : '${selectedBus['bus_number']} - ${selectedBus['bus_name']}',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 17,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          _isConnecting
                              ? 'Connecting securely...'
                              : _isSharing
                                  ? 'Live Tracking Active'
                                  : 'Tracking Stopped',
                          style: TextStyle(
                            color: _isSharing
                                ? Colors.greenAccent
                                : Colors.orangeAccent,
                            fontSize: 16,
                          ),
                        ),
                        if (_currentPosition != null) ...[
                          const SizedBox(height: 8),
                          Text(
                            'Latitude: ${_currentPosition!.latitude.toStringAsFixed(5)}',
                            style: const TextStyle(color: Colors.white),
                          ),
                          Text(
                            'Longitude: ${_currentPosition!.longitude.toStringAsFixed(5)}',
                            style: const TextStyle(color: Colors.white),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 15),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(15),
                      border: Border.all(color: Colors.deepPurple),
                    ),
                    child: DropdownButton<int>(
                      value: _selectedBusId,
                      isExpanded: true,
                      underline: const SizedBox(),
                      hint: const Text('No assigned active buses'),
                      items: _assignedBuses.map((bus) {
                        final id = int.parse(bus['id'].toString());
                        return DropdownMenuItem<int>(
                          value: id,
                          child: Text(
                            '${bus['bus_number']} - ${bus['bus_name']}',
                          ),
                        );
                      }).toList(),
                      onChanged: _isSharing
                          ? null
                          : (value) => setState(() => _selectedBusId = value),
                    ),
                  ),
                  const SizedBox(height: 24),
                  SizedBox(
                    height: 55,
                    child: ElevatedButton.icon(
                      onPressed: _isConnecting || _selectedBusId == null
                          ? null
                          : _isSharing
                              ? _stopSharing
                              : _startSharing,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: _isSharing ? Colors.red : Colors.green,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(15),
                        ),
                      ),
                      icon: Icon(_isSharing ? Icons.stop : Icons.play_arrow),
                      label: Text(
                        _isSharing ? 'Stop Sharing' : 'Start Sharing',
                        style: const TextStyle(fontSize: 18),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    height: 55,
                    child: ElevatedButton.icon(
                      onPressed: _openBusTracking,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.deepPurple,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(15),
                        ),
                      ),
                      icon: const Icon(Icons.location_searching),
                      label: const Text(
                        'Search & Track Bus',
                        style: TextStyle(fontSize: 18),
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  const Card(
                    child: Padding(
                      padding: EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Driver Instructions',
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          SizedBox(height: 10),
                          Text('• Only your assigned active buses are shown.'),
                          Text('• Enable GPS on your device.'),
                          Text('• Tap Start Sharing to send live location.'),
                          Text('• Location is sent every 5 seconds.'),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}
