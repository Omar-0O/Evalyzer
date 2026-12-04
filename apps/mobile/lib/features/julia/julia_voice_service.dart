import 'dart:async';
import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:speech_to_text/speech_to_text.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

/// Julia Voice Engine:
/// 1) Fetches short-lived Ephemeral Token from `/api/ai/token` (never raw key)
/// 2) Connects to Gemini 3.8 Live WebSocket when token is available for real-time voice prompts
/// 3) Enforces strict single-speaker mutex so two utterances NEVER talk at the same time
/// 4) Supports Arabic (`ar-EG` / `ar_EG`) and English (`en-US` / `en_US`) speech input + TTS output
class JuliaVoiceService extends ChangeNotifier {
  final Dio dio;
  final FlutterTts _tts = FlutterTts();
  final SpeechToText _stt = SpeechToText();

  WebSocketChannel? _channel;
  StreamSubscription? _wsSub;

  bool isConnected = false;
  bool isSpeaking = false;
  bool isListening = false;
  bool isLoading = false;
  String liveMode = 'GUIDED_TTS'; // GEMINI_LIVE_WS | GUIDED_TTS
  String lastUtterance = '';

  int _speechEpoch = 0;

  JuliaVoiceService(this.dio) {
    _tts.setCompletionHandler(() {
      isSpeaking = false;
      notifyListeners();
    });
    _tts.setCancelHandler(() {
      isSpeaking = false;
      notifyListeners();
    });
  }

  Future<void> connect({bool isAr = true}) async {
    if (isLoading || isConnected) return;
    isLoading = true;
    notifyListeners();

    try {
      await _tts.setLanguage(isAr ? 'ar-EG' : 'en-US');
      await _tts.setSpeechRate(isAr ? 0.50 : 0.48);
      await _tts.setPitch(1.03);
      await _tts.awaitSpeakCompletion(true);

      final res = await dio.post('/ai/token');
      final data = res.data as Map<String, dynamic>;
      final token = data['token']?.toString();
      final available = data['available'] == true;

      if (available && token != null && token.isNotEmpty && data['hasRawKey'] != true) {
        final wsUri = Uri.parse(
          'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=$token',
        );
        try {
          _channel = WebSocketChannel.connect(wsUri);
          _channel!.sink.add(
            jsonEncode({
              'setup': {
                'model': 'models/${data['model'] ?? 'gemini-3.8-live'}',
                'generationConfig': {
                  'responseModalities': ['TEXT'],
                },
                'systemInstruction': {
                  'parts': [
                    {
                      'text': isAr
                          ? 'أنتِ جوليا، مستشارة دافئة للعناية بالبشرة والشعر باللهجة المصرية اللطيفة. تحدثي بجمل قصيرة ومريحة بدون أي مصطلحات طبية معقدة.'
                          : 'You are Julia, a warm skincare and haircare advisor. Keep responses brief, friendly, and supportive.'
                    }
                  ]
                }
              }
            }),
          );
          _wsSub = _channel!.stream.listen(
            (event) {
              try {
                final decoded = jsonDecode(event.toString()) as Map<String, dynamic>;
                final parts = decoded['serverContent']?['modelTurn']?['parts'] as List?;
                if (parts != null) {
                  final text = parts
                      .whereType<Map>()
                      .map((p) => p['text']?.toString() ?? '')
                      .join(' ')
                      .trim();
                  if (text.isNotEmpty) {
                    unawaited(speak(text, isAr: isAr));
                  }
                }
              } catch (_) {}
            },
            onError: (_) {
              liveMode = 'GUIDED_TTS';
            },
          );
          liveMode = 'GEMINI_LIVE_WS';
        } catch (_) {
          liveMode = 'GUIDED_TTS';
        }
      } else {
        liveMode = 'GUIDED_TTS';
      }

      isConnected = true;
    } catch (_) {
      isConnected = true;
      liveMode = 'GUIDED_TTS';
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  /// Strict single-speaker mutex: stops any active TTS & ignores stale callbacks.
  Future<void> speak(String text, {bool isAr = true}) async {
    final clean = text.trim();
    if (clean.isEmpty) return;

    final epoch = ++_speechEpoch;
    try {
      if (isListening) {
        await stopListening();
      }
      await _tts.stop();
      if (epoch != _speechEpoch) return;

      lastUtterance = clean;
      isSpeaking = true;
      notifyListeners();

      await _tts.setLanguage(isAr ? 'ar-EG' : 'en-US');
      await _tts.speak(clean);
    } catch (_) {
      // Safe fallback when TTS engine isn't present in test environment
    } finally {
      if (epoch == _speechEpoch) {
        isSpeaking = false;
        notifyListeners();
      }
    }
  }

  Future<void> startListening({
    required bool isAr,
    required void Function(String recognizedWords) onResult,
  }) async {
    if (isSpeaking) {
      await _tts.stop();
      isSpeaking = false;
    }
    final available = await _stt.initialize();
    if (!available) return;

    isListening = true;
    notifyListeners();

    await _stt.listen(
      listenOptions: SpeechListenOptions(
        localeId: isAr ? 'ar_EG' : 'en_US',
        listenFor: const Duration(seconds: 10),
        pauseFor: const Duration(seconds: 3),
      ),
      onResult: (res) {
        if (res.finalResult && res.recognizedWords.trim().isNotEmpty) {
          isListening = false;
          notifyListeners();
          onResult(res.recognizedWords.trim());
        }
      },
    );
  }

  Future<void> stopListening() async {
    if (!isListening) return;
    await _stt.stop();
    isListening = false;
    notifyListeners();
  }

  Future<void> disconnect() async {
    _speechEpoch++;
    await stopListening();
    try {
      await _tts.stop();
    } catch (_) {}
    await _wsSub?.cancel();
    await _channel?.sink.close();
    _channel = null;
    isConnected = false;
    isSpeaking = false;
    notifyListeners();
  }

  @override
  void dispose() {
    unawaited(disconnect());
    super.dispose();
  }
}
