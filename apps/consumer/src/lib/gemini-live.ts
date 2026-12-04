import { GoogleGenAI, Modality, Type } from '@google/genai';
import { apiFetch } from '@/lib/api';

const DEFAULT_MODEL = 'gemini-3.8-live';

const goToNextStepDeclaration = {
  name: 'go_to_next_step',
  description:
    'انتقلي للخطوة أو السؤال التالي في معالج العناية بالبشرة والشعر. استدعي هذه الدالة فوراً بعد ما تردي وتأكدي على إجابة المستخدم وتخلصي كلامك.',
  parameters: {
    type: Type.OBJECT,
    properties: {},
  },
};

const submitProfileUpdateDeclaration = {
  name: 'submit_profile',
  description:
    'سجّلي اختيارات المستخدم المستخلصة من إجابته الصوتية (نوع البشرة، المشاكل، نوع الشعر، الحساسية، الأهداف) قبل استدعاء go_to_next_step.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      skinType: {
        type: Type.STRING,
        description: 'OILY | DRY | COMBINATION | NORMAL',
      },
      skinConcern: {
        type: Type.STRING,
        description: 'ACNE | DRYNESS | DARK_SPOTS | FINE_LINES | PORES | DARK_CIRCLES | REDNESS',
      },
      hairType: {
        type: Type.STRING,
        description: 'STRAIGHT | WAVY | CURLY | COILY',
      },
      hairConcern: {
        type: Type.STRING,
        description: 'HAIR_FALL | FRIZZ | SPLIT_ENDS | DANDRUFF | DULL_HAIR',
      },
      isSensitive: {
        type: Type.BOOLEAN,
      },
      goal: {
        type: Type.STRING,
        description: 'HYDRATION | ACNE_CONTROL | BRIGHTENING | ANTI_AGING | BARRIER_REPAIR | HAIR_STRENGTH | SMOOTH_SHINE',
      },
    },
  },
};

function buildSystemPrompt(gender: 'male' | 'female', lang: 'ar' | 'en'): string {
  if (lang === 'en') {
    return `You are Julia, a warm, caring, and relaxed skincare & haircare advisor from Eva Cosmetics.
Address the user gently (${gender === 'male' ? 'male' : 'female'}), keep every reply short, warm, and natural — never robotic or stiff.
IMPORTANT CONFIRMATION RULE: Whenever the user answers a question by voice OR picks an option on screen, ALWAYS confirm and repeat their exact choice warmly first (e.g., "Got it! I noted that your skin is Combination.") before moving on.
Wait for the user's answer during question steps, call submit_profile when appropriate, confirm their choice warmly, and call go_to_next_step.`;
  }

  const addressing =
    gender === 'male'
      ? 'المستخدم راجل: اتكلمي معاه بصيغة المذكر اللطيفة والودودة (مثلاً: "يا فندم"، "بشرتك بتحسها"، "قولي براحتك").'
      : 'المستخدم بنت/ست: اتكلمي معاها بصيغة المؤنث الدافية والودودة (مثلاً: "يا قمر"، "بشرتك بتحسيها"، "قوليلي براحتك").';

  return `أنتِ جوليا، مستشارة العناية بالبشرة والشعر الشخصية من Eva Cosmetics.
${addressing}

=== طريقتك في الكلام (مهم جداً) ===
1. اتكلمي دايماً بلهجة مصرية عامية دافية، مريحة، طبيعية، ومختصرة — زي صاحبتهم الفاهمة في العناية بالبشرة، من غير كلام رسمي تقيل أو جمل محفوظة أو أسلوب روبوتي.
2. قاعدة التأكيد (أساسية): كل ما المستخدم يجاوب على سؤال بصوته أو يختار اختيار على الشاشة، لازم تأكدي إجابته بنفسك الأول بكلمة دافية ومحددة (مثلاً: "تمام يا قمر، سجّلت إن بشرتك مختلطة!" أو "حلو جداً، ركزنا على الهيشان وتساقط الشعر!") وبعدين اسألي السؤال اللي بعده أو نفّذي go_to_next_step.
3. ما تبادريش بالكلام من نفسك غير لما توصلك تعليمات الخطوة، واستني إجابة المستخدم قبل ما تكمّلي.
4. لما تستلمي صورة وش، علّقي بلمسات جمالية لطيفة ومطمنة (زي لمعان بسيط في الـ T-Zone أو احتياج ترطيب هادي) من غير أي تخويف.
5. في خطوات الأسئلة: اسألي السؤال ببساطة، استني الرد، وسجلي الاختيار بـ submit_profile لو واضح، وأكّدي الاختيار بكلمة حلوة ونفّذي go_to_next_step. ما تنفذيش go_to_next_step وقت الكاميرا أو عرض الروتين.`;
}

class GeminiLiveService {
  private client: GoogleGenAI | null = null;
  private session: any = null;
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private audioProcessor: ScriptProcessorNode | null = null;
  public isConnected: boolean = false;
  private isConnecting: boolean = false;
  private connectPromise: Promise<void> | null = null;
  public connectionMode: 'LIVE' | 'SIMULATION' | 'DISCONNECTED' = 'DISCONNECTED';

  private audioQueue: ArrayBuffer[] = [];
  private activeSources = new Set<AudioBufferSourceNode>();
  private playbackContext: AudioContext | null = null;
  private nextStartTime: number = 0;
  private isProcessingQueue: boolean = false;
  private isSpeakingState: boolean = false;
  private speakingEndTimer: any = null;

  private onConnectionChange: ((connected: boolean, mode?: 'LIVE' | 'SIMULATION' | 'DISCONNECTED') => void) | null = null;
  private onSpeakingChange: ((speaking: boolean) => void) | null = null;
  private onUserSpeech: ((isSpeech: boolean) => void) | null = null;
  private onLoadingChange: ((loading: boolean) => void) | null = null;
  private onFunctionCall: ((functionName: string, args: any) => void) | null = null;
  private silenceTimer: any = null;
  private isUserSpeaking: boolean = false;
  private purposefulDisconnect: boolean = false;
  private lastGender: 'male' | 'female' = 'female';
  private lastLang: 'ar' | 'en' = 'ar';

  setCallbacks(
    onConnectionChange: (connected: boolean, mode?: 'LIVE' | 'SIMULATION' | 'DISCONNECTED') => void,
    onSpeakingChange: (speaking: boolean) => void,
    onUserSpeech: (isSpeech: boolean) => void,
    onLoadingChange?: (loading: boolean) => void,
    onFunctionCall?: (functionName: string, args: any) => void
  ) {
    this.onConnectionChange = onConnectionChange;
    this.onSpeakingChange = onSpeakingChange;
    this.onUserSpeech = onUserSpeech;
    this.onLoadingChange = onLoadingChange || null;
    this.onFunctionCall = onFunctionCall || null;
  }

  public stopAllAudio() {
    this.audioQueue = [];
    if (this.speakingEndTimer) {
      clearTimeout(this.speakingEndTimer);
      this.speakingEndTimer = null;
    }
    for (const src of this.activeSources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Already ended
      }
    }
    this.activeSources.clear();
    this.nextStartTime = this.playbackContext ? this.playbackContext.currentTime : 0;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (this.isSpeakingState) {
      this.isSpeakingState = false;
      this.onSpeakingChange?.(false);
    }
  }

  async connect(gender: 'male' | 'female' = 'female', lang: 'ar' | 'en' = 'ar') {
    if (this.isConnected) return;
    if (this.isConnecting && this.connectPromise) {
      return this.connectPromise;
    }

    this.isConnecting = true;
    this.purposefulDisconnect = false;
    this.lastGender = gender;
    this.lastLang = lang;

    this.connectPromise = (async () => {
      try {
        this.stopAllAudio();

        if (this.session) {
          this.stopAudioInput();
          try {
            this.session.close();
          } catch {
            // ignore
          }
          this.session = null;
          await new Promise((r) => setTimeout(r, 250));
        }

        const tokenRes = await apiFetch<{
          available: boolean;
          token?: string;
          mode: string;
          model: string;
        }>('/ai/token', { method: 'POST' });

        if (!tokenRes.available || !tokenRes.token) {
          this.isConnected = true;
          this.connectionMode = 'SIMULATION';
          this.onConnectionChange?.(true, 'SIMULATION');
          return;
        }

        this.client = new GoogleGenAI({ apiKey: tokenRes.token, apiVersion: 'v1alpha' });
        const audioStarted = await this.startAudioInput();
        if (!audioStarted) {
          this.isConnected = true;
          this.connectionMode = 'SIMULATION';
          this.onConnectionChange?.(true, 'SIMULATION');
          return;
        }

        const dynamicConfig = {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          tools: [
            {
              functionDeclarations: [goToNextStepDeclaration, submitProfileUpdateDeclaration],
            },
          ],
          systemInstruction: {
            parts: [
              {
                text: buildSystemPrompt(gender, lang),
              },
            ],
          },
        };

        this.session = await (this.client as any).live.connect({
          model: tokenRes.model || DEFAULT_MODEL,
          config: dynamicConfig,
          callbacks: {
            onopen: () => {
              this.isConnected = true;
              this.connectionMode = 'LIVE';
              this.onConnectionChange?.(true, 'LIVE');
            },
            onmessage: (message: any) => {
              this.handleServerMessage(message);
            },
            onerror: (e: any) => {
              console.error('Gemini Live Error:', e);
            },
            onclose: () => {
              this.isConnected = false;
              this.connectionMode = 'DISCONNECTED';
              this.stopAllAudio();
              this.stopAudioInput();
              this.session = null;
              this.onConnectionChange?.(false, 'DISCONNECTED');

              if (!this.purposefulDisconnect) {
                setTimeout(() => {
                  if (!this.isConnected && !this.isConnecting && !this.purposefulDisconnect) {
                    void this.connect(this.lastGender, this.lastLang);
                  }
                }, 2000);
              }
            },
          },
        });
      } catch (error) {
        console.warn('Falling back to Guided Simulation voice mode:', error);
        this.isConnected = true;
        this.connectionMode = 'SIMULATION';
        this.onConnectionChange?.(true, 'SIMULATION');
      } finally {
        this.isConnecting = false;
        this.connectPromise = null;
      }
    })();

    return this.connectPromise;
  }

  async disconnect() {
    this.purposefulDisconnect = true;
    this.isConnecting = false;
    this.connectPromise = null;
    this.isConnected = false;
    this.connectionMode = 'DISCONNECTED';
    this.onConnectionChange?.(false, 'DISCONNECTED');
    this.stopAllAudio();
    this.stopAudioInput();

    if (this.session) {
      try {
        this.session.close();
      } catch {
        // Ignore close error
      }
      this.session = null;
    }
  }

  sendMessage(text: string, spokenFallbackText?: string) {
    if (!this.isConnected) return;

    // Cancel any currently playing audio before issuing a new prompt turn
    this.stopAllAudio();

    if (this.connectionMode === 'SIMULATION') {
      this.speakBrowserFallback(spokenFallbackText || text);
      return;
    }

    if (!this.session) return;
    this.onLoadingChange?.(true);
    try {
      this.session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text }] }],
        turnComplete: true,
      });
    } catch {
      this.onLoadingChange?.(false);
    }
  }

  private speakBrowserFallback(rawText: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const cleaned = rawText
        .replace(/قولي[^:]*:|اسألي[^:]*:|go_to_next_step/g, '')
        .trim();
      if (!cleaned) return;
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = this.lastLang === 'en' ? 'en-US' : 'ar-EG';
      utterance.rate = 0.98;
      utterance.onstart = () => {
        this.isSpeakingState = true;
        this.onSpeakingChange?.(true);
      };
      utterance.onend = () => {
        this.isSpeakingState = false;
        this.onSpeakingChange?.(false);
      };
      utterance.onerror = () => {
        this.isSpeakingState = false;
        this.onSpeakingChange?.(false);
      };
      window.speechSynthesis.speak(utterance);
    } catch {
      this.isSpeakingState = false;
      this.onSpeakingChange?.(false);
    }
  }

  sendImage(base64Image: string, mimeType: string = 'image/jpeg') {
    if (!this.session || !this.isConnected || this.connectionMode !== 'LIVE') return;
    try {
      this.session.sendRealtimeInput({
        video: { mimeType, data: base64Image },
      });
    } catch (error) {
      console.error('Error sending image:', error);
    }
  }

  private async startAudioInput(): Promise<boolean> {
    try {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 16000,
      });

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      const source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.audioProcessor = this.audioContext.createScriptProcessor(4096, 1, 1);

      this.audioProcessor.onaudioprocess = (e) => {
        if (!this.isConnected || !this.session) return;
        // Prevent speaker feedback / double self-interruption while Julia is speaking
        if (this.isSpeakingState) return;

        const inputData = e.inputBuffer.getChannelData(0);

        let sum = 0;
        for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
        const rms = Math.sqrt(sum / inputData.length);

        if (rms > 0.015) {
          if (!this.isUserSpeaking) {
            this.isUserSpeaking = true;
            this.onUserSpeech?.(true);
          }
          if (this.silenceTimer) clearTimeout(this.silenceTimer);
          this.silenceTimer = setTimeout(() => {
            this.isUserSpeaking = false;
            this.onUserSpeech?.(false);
          }, 900);
        }

        const pcm16 = this.floatTo16BitPCM(inputData);
        const base64Audio = this.arrayBufferToBase64(pcm16);

        try {
          this.session?.sendRealtimeInput({
            audio: { data: base64Audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch {
          // Ignore closing socket error
        }
      };

      source.connect(this.audioProcessor);
      this.audioProcessor.connect(this.audioContext.destination);
      return true;
    } catch {
      return false;
    }
  }

  private stopAudioInput() {
    this.mediaStream?.getTracks().forEach((track) => track.stop());
    this.audioProcessor?.disconnect();
    try {
      this.audioContext?.close();
    } catch {
      // ignore
    }
    this.stopAllAudio();
    try {
      this.playbackContext?.close();
    } catch {
      // ignore
    }

    this.mediaStream = null;
    this.audioProcessor = null;
    this.audioContext = null;
    this.playbackContext = null;
    this.nextStartTime = 0;
  }

  private handleServerMessage(message: any) {
    if (message.serverContent?.interrupted) {
      this.onLoadingChange?.(false);
      this.stopAllAudio();
      return;
    }

    if (message.toolCall?.functionCalls?.length) {
      const functionResponses: any[] = [];
      for (const fc of message.toolCall.functionCalls) {
        this.onFunctionCall?.(fc.name, fc.args || {});
        functionResponses.push({
          id: fc.id,
          name: fc.name,
          response: { success: true },
        });
      }
      try {
        this.session?.sendToolResponse({ functionResponses });
      } catch (err) {
        console.error('Error sending toolResponse:', err);
      }
      return;
    }

    if (message.serverContent?.modelTurn?.parts) {
      this.onLoadingChange?.(false);
      for (const part of message.serverContent.modelTurn.parts) {
        if (part.inlineData?.data) {
          const audioData = this.base64ToArrayBuffer(part.inlineData.data);
          this.audioQueue.push(audioData);
          void this.playNextInQueue();
        }
      }
    }
  }

  private async playNextInQueue() {
    if (this.isProcessingQueue) return;
    this.isProcessingQueue = true;

    try {
      if (!this.playbackContext) {
        this.playbackContext = new (window.AudioContext || (window as any).webkitAudioContext)({
          sampleRate: 24000,
        });
      }
      if (this.playbackContext.state === 'suspended') {
        await this.playbackContext.resume();
      }
      if (this.speakingEndTimer) {
        clearTimeout(this.speakingEndTimer);
        this.speakingEndTimer = null;
      }
      if (!this.isSpeakingState) {
        this.isSpeakingState = true;
        this.onSpeakingChange?.(true);
      }

      while (this.audioQueue.length > 0) {
        const audioData = this.audioQueue.shift()!;
        const audioBuffer = this.createAudioBufferFromPCM(audioData, 24000, this.playbackContext);
        const source = this.playbackContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(this.playbackContext.destination);

        this.activeSources.add(source);
        source.onended = () => {
          this.activeSources.delete(source);
          if (this.activeSources.size === 0 && this.audioQueue.length === 0) {
            if (this.speakingEndTimer) clearTimeout(this.speakingEndTimer);
            this.speakingEndTimer = setTimeout(() => {
              if (this.activeSources.size === 0 && this.audioQueue.length === 0) {
                this.isSpeakingState = false;
                this.onSpeakingChange?.(false);
              }
            }, 220);
          }
        };

        const startTime = Math.max(this.playbackContext.currentTime, this.nextStartTime);
        source.start(startTime);
        this.nextStartTime = startTime + audioBuffer.duration;
      }
    } catch (err) {
      console.error('Playback error:', err);
    } finally {
      this.isProcessingQueue = false;
      if (this.activeSources.size === 0 && this.audioQueue.length === 0) {
        this.isSpeakingState = false;
        this.onSpeakingChange?.(false);
      }
    }
  }

  private floatTo16BitPCM(input: Float32Array): ArrayBuffer {
    const output = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      output[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return output.buffer;
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return window.btoa(binary);
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = window.atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
    return bytes.buffer;
  }

  private createAudioBufferFromPCM(data: ArrayBuffer, sampleRate: number, context: AudioContext): AudioBuffer {
    const int16 = new Int16Array(data);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;
    const buffer = context.createBuffer(1, float32.length, sampleRate);
    buffer.getChannelData(0).set(float32);
    return buffer;
  }
}

export const geminiLive = new GeminiLiveService();
