import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../features/auth/auth_provider.dart';
import '../../features/auth/auth_screen.dart';
import '../../features/julia/julia_consult_screen.dart';
import '../../features/products/product_detail_screen.dart';
import '../../features/shell/main_shell.dart';
import '../theme/app_theme.dart';
import '../widgets/glass_widgets.dart';

class _RouterRefreshNotifier extends ChangeNotifier {
  void refresh() => notifyListeners();
}

final routerProvider = Provider<GoRouter>((ref) {
  final refreshNotifier = _RouterRefreshNotifier();
  ref.listen<AuthState>(authProvider, (_, _) => refreshNotifier.refresh());
  ref.onDispose(refreshNotifier.dispose);

  return GoRouter(
    initialLocation: '/splash',
    refreshListenable: refreshNotifier,
    redirect: (context, state) {
      final auth = ref.read(authProvider);
      final loc = state.matchedLocation;

      if (!auth.initialized) {
        return loc == '/splash' ? null : '/splash';
      }
      if (!auth.isAuthenticated) {
        return loc == '/auth' ? null : '/auth';
      }
      if (!auth.user!.hasProfile) {
        return loc == '/julia' ? null : '/julia';
      }
      if (loc == '/auth' || loc == '/splash') {
        return '/shell';
      }
      return null;
    },
    routes: [
      GoRoute(
        path: '/splash',
        builder: (_, _) => const _SplashScreen(),
      ),
      GoRoute(
        path: '/auth',
        builder: (_, _) => const AuthScreen(),
      ),
      GoRoute(
        path: '/julia',
        builder: (_, _) => const JuliaConsultScreen(),
      ),
      GoRoute(
        path: '/shell',
        builder: (_, _) => const MainShell(),
      ),
      GoRoute(
        path: '/product/:id',
        builder: (_, state) => ProductDetailScreen(
          productId: state.pathParameters['id'] ?? '',
        ),
      ),
    ],
  );
});

class _SplashScreen extends StatelessWidget {
  const _SplashScreen();

  @override
  Widget build(BuildContext context) {
    final tokens = EvalyzerTokens.of(context);
    return Scaffold(
      body: EditorialBackdrop(
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const JuliaOrb(size: 112, isLoading: true),
              const SizedBox(height: 16),
              Text(
                'Evalyzer',
                style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: tokens.ink),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
