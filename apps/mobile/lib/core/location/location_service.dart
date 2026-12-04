import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

class UserCoords {
  final double lat;
  final double lng;
  final bool isLiveGps;

  const UserCoords({required this.lat, required this.lng, this.isLiveGps = false});
}

class LocationNotifier extends AsyncNotifier<UserCoords?> {
  @override
  Future<UserCoords?> build() async {
    return _tryGetLocation(requestPermission: false);
  }

  Future<UserCoords?> requestAndRefresh() async {
    state = const AsyncValue.loading();
    final coords = await _tryGetLocation(requestPermission: true);
    state = AsyncValue.data(coords);
    return coords;
  }

  Future<UserCoords?> _tryGetLocation({required bool requestPermission}) async {
    try {
      final enabled = await Geolocator.isLocationServiceEnabled();
      if (!enabled) return null;

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied && requestPermission) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return null;
      }

      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.medium,
          timeLimit: Duration(seconds: 6),
        ),
      );
      return UserCoords(lat: pos.latitude, lng: pos.longitude, isLiveGps: true);
    } catch (_) {
      return null;
    }
  }
}

final locationProvider = AsyncNotifierProvider<LocationNotifier, UserCoords?>(LocationNotifier.new);
