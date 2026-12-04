import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

export interface WeatherSnapshot {
  city: string;
  tempC: number;
  humidity: number;
  uvIndex: number;
  advisoryEn: string;
  advisoryAr: string;
  mode: 'LIVE' | 'SIMULATION';
}

export interface AwarenessObservation {
  zone: string;
  observationEn: string;
  observationAr: string;
}

const REGION_BASE_CLIMATE: Record<string, { tempC: number; humidity: number; uvIndex: number; city: string }> = {
  CAIRO: { city: 'Cairo', tempC: 29, humidity: 42, uvIndex: 8 },
  GIZA: { city: 'Giza', tempC: 30, humidity: 38, uvIndex: 8 },
  ALEXANDRIA: { city: 'Alexandria', tempC: 25, humidity: 68, uvIndex: 6 },
  DAKAHLIA: { city: 'Mansoura', tempC: 27, humidity: 58, uvIndex: 7 },
  SHARKIA: { city: 'Zagazig', tempC: 28, humidity: 52, uvIndex: 7 },
  GHARBIA: { city: 'Tanta', tempC: 27, humidity: 55, uvIndex: 7 },
  RED_SEA: { city: 'Hurghada', tempC: 33, humidity: 46, uvIndex: 10 },
  ASSIUT: { city: 'Assiut', tempC: 34, humidity: 26, uvIndex: 9 },
  LUXOR: { city: 'Luxor', tempC: 36, humidity: 22, uvIndex: 10 },
  ASWAN: { city: 'Aswan', tempC: 38, humidity: 18, uvIndex: 11 },
};

export async function fetchWeatherContext(region: string = 'CAIRO'): Promise<WeatherSnapshot> {
  const key = process.env.OPENWEATHER_API_KEY;
  const fallback = REGION_BASE_CLIMATE[region.toUpperCase()] || REGION_BASE_CLIMATE.CAIRO;

  let tempC = fallback.tempC;
  let humidity = fallback.humidity;
  let uvIndex = fallback.uvIndex;
  let mode: 'LIVE' | 'SIMULATION' = 'SIMULATION';

  if (key && key.trim().length > 5) {
    try {
      const resp = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(fallback.city)},EG&units=metric&appid=${key}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (resp.ok) {
        const json: any = await resp.json();
        tempC = Math.round(json.main?.temp ?? tempC);
        humidity = Math.round(json.main?.humidity ?? humidity);
        const cloudsPct = Number(json.clouds?.all ?? 10);
        uvIndex = Math.max(3, Math.round(fallback.uvIndex * (1 - (cloudsPct / 100) * 0.45)));
        mode = 'LIVE';
      }
    } catch {
      // Graceful fallback to regional climate snapshot
    }
  }

  let advisoryEn = 'Balanced climate today — maintain consistent morning SPF and evening hydration.';
  let advisoryAr = 'الطقس معتدل اليوم — حافظي على واقي الشمس صباحاً والترطيب المتوازن مساءً.';

  if (uvIndex >= 8 && humidity < 35) {
    advisoryEn = `High UV (${uvIndex}) & dry air (${humidity}% humidity) in ${fallback.city}: broad-spectrum SPF 50+ and rich hyaluronic/ceramide hydration are prioritized.`;
    advisoryAr = `مؤشر أشعة الشمس مرتفع (${uvIndex}) مع جفاف الهواء (${humidity}% رطوبة) في ${fallback.city}: تم إعطاء الأولوية لواقي شمس SPF 50+ وترطيب عميق بالهيالورونيك والسيراميد.`;
  } else if (uvIndex >= 8) {
    advisoryEn = `High UV Index (${uvIndex}) in ${fallback.city}: broad-spectrum SPF 50+ reapplication every 2 hours is essential.`;
    advisoryAr = `مؤشر الأشعة فوق البنفسجية مرتفع (${uvIndex}) في ${fallback.city}: يُنصح باستخدام واقي شمس SPF 50+ وتجديده كل ساعتين.`;
  } else if (humidity >= 65) {
    advisoryEn = `Humid coastal air (${humidity}% humidity) in ${fallback.city}: lightweight, non-comedogenic textures and frizz-shielding hair care are prioritized.`;
    advisoryAr = `رطوبة مرتفعة (${humidity}%) في ${fallback.city}: تم اختيار تركيبات خفيفة سريعة الامتصاص للبشرة وحماية مضادة لهيشان الشعر.`;
  }

  return {
    city: fallback.city,
    tempC,
    humidity,
    uvIndex,
    advisoryEn,
    advisoryAr,
    mode,
  };
}

export async function processPaymentAdapter(params: {
  orderNumber: string;
  amountEgp: number;
  method: 'CARD' | 'ONLINE_CARD' | 'CASH';
  customerEmail?: string;
  customerPhone?: string;
}): Promise<{
  provider: 'PAYMOB' | 'MOCK' | 'CASH_IN_STORE';
  status: 'SUCCESS' | 'PENDING';
  transactionRef: string;
  checkoutUrl?: string;
}> {
  if (params.method === 'CASH') {
    return {
      provider: 'CASH_IN_STORE',
      status: 'SUCCESS',
      transactionRef: `POS-${Date.now()}`,
    };
  }

  const paymobKey = process.env.PAYMOB_API_KEY?.trim();
  const integrationId = process.env.PAYMOB_INTEGRATION_ID?.trim();
  const iframeId = process.env.PAYMOB_IFRAME_ID?.trim();

  if (paymobKey && paymobKey.length > 5 && integrationId && iframeId) {
    try {
      const authRes = await fetch('https://accept.paymob.com/api/auth/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: paymobKey }),
        signal: AbortSignal.timeout(8000),
      });
      if (authRes.ok) {
        const authJson: any = await authRes.json();
        const authToken = authJson.token;
        const amountCents = Math.round(params.amountEgp * 100);

        const orderRes = await fetch('https://accept.paymob.com/api/ecommerce/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            auth_token: authToken,
            delivery_needed: 'false',
            amount_cents: amountCents,
            currency: 'EGP',
            merchant_order_id: params.orderNumber,
            items: [],
          }),
          signal: AbortSignal.timeout(8000),
        });

        if (orderRes.ok) {
          const orderJson: any = await orderRes.json();
          const payKeyRes = await fetch('https://accept.paymob.com/api/acceptance/payment_keys', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              auth_token: authToken,
              amount_cents: amountCents,
              expiration: 3600,
              order_id: orderJson.id,
              billing_data: {
                first_name: 'Evalyzer',
                last_name: 'Customer',
                email: params.customerEmail || 'guest@evalyzer.com',
                phone_number: params.customerPhone || '01000000000',
                apartment: 'NA',
                floor: 'NA',
                street: 'NA',
                building: 'NA',
                shipping_method: 'NA',
                postal_code: 'NA',
                city: 'Cairo',
                country: 'EG',
                state: 'Cairo',
              },
              currency: 'EGP',
              integration_id: Number(integrationId),
            }),
            signal: AbortSignal.timeout(8000),
          });

          if (payKeyRes.ok) {
            const payKeyJson: any = await payKeyRes.json();
            return {
              provider: 'PAYMOB',
              status: 'PENDING',
              transactionRef: String(orderJson.id),
              checkoutUrl: `https://accept.paymob.com/api/acceptance/iframes/${iframeId}?payment_token=${payKeyJson.token}`,
            };
          }
        }
      }
    } catch (err) {
      console.warn('Paymob integration fallback to simulation:', err instanceof Error ? err.message : String(err));
    }
  }

  return {
    provider: 'MOCK',
    status: 'SUCCESS',
    transactionRef: `SIM-PAY-${params.orderNumber}-${Math.floor(1000 + Math.random() * 9000)}`,
  };
}

export function verifyPaymobHmac(obj: any, receivedHmac: string): boolean {
  const secret = process.env.PAYMOB_HMAC_SECRET?.trim();
  if (!secret || !obj || !receivedHmac) return false;

  const concatenated = [
    obj.amount_cents,
    obj.created_at,
    obj.currency,
    obj.error_occured,
    obj.has_parent_transaction,
    obj.id,
    obj.integration_id,
    obj.is_3d_secure,
    obj.is_auth,
    obj.is_capture,
    obj.is_refunded,
    obj.is_standalone_payment,
    obj.is_voided,
    obj.order?.id,
    obj.owner,
    obj.pending,
    obj.source_data?.pan,
    obj.source_data?.sub_type,
    obj.source_data?.type,
    obj.success,
  ]
    .map((v) => String(v ?? ''))
    .join('');

  const expectedBuf = Buffer.from(crypto.createHmac('sha512', secret).update(concatenated).digest('hex').toLowerCase(), 'utf8');
  const receivedBuf = Buffer.from(String(receivedHmac).trim().toLowerCase(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export async function sendPushNotificationAdapter(params: {
  userId?: string;
  deviceToken?: string;
  title: string;
  body: string;
}): Promise<{ delivered: boolean; mode: 'LIVE' | 'SIMULATION' }> {
  const fcmKey = process.env.FCM_SERVER_KEY?.trim();
  if (fcmKey && fcmKey.length > 5 && params.deviceToken) {
    try {
      const resp = await fetch('https://fcm.googleapis.com/fcm/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `key=${fcmKey}`,
        },
        body: JSON.stringify({
          to: params.deviceToken,
          notification: { title: params.title, body: params.body },
        }),
        signal: AbortSignal.timeout(8000),
      });
      return { delivered: resp.ok, mode: 'LIVE' };
    } catch {
      return { delivered: false, mode: 'LIVE' };
    }
  }
  return { delivered: true, mode: 'SIMULATION' };
}

export async function syncExternalInventoryAdapter(params: {
  pharmacyId: string;
  reason: string;
  items: Array<{ productId: string; quantityDelta: number }>;
}): Promise<{ synced: boolean; mode: 'LIVE' | 'SIMULATION' }> {
  const erpUrl = process.env.EVA_INVENTORY_API_URL?.trim();
  if (!erpUrl) return { synced: false, mode: 'SIMULATION' };
  try {
    const resp = await fetch(erpUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...params, timestamp: new Date().toISOString() }),
      signal: AbortSignal.timeout(8000),
    });
    return { synced: resp.ok, mode: 'LIVE' };
  } catch {
    return { synced: false, mode: 'LIVE' };
  }
}

export async function triggerWorkflowWebhook(event: string, payload: Record<string, unknown>) {
  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (!webhookUrl) return { triggered: false, mode: 'SIMULATION' as const };
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, timestamp: new Date().toISOString(), payload }),
      signal: AbortSignal.timeout(8000),
    });
    return { triggered: true, mode: 'LIVE' as const };
  } catch {
    return { triggered: false, mode: 'LIVE' as const };
  }
}

export async function createGeminiSessionToken(): Promise<{
  available: boolean;
  token?: string;
  mode: 'EPHEMERAL_TOKEN' | 'SIMULATION';
  model: string;
  message?: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = 'gemini-3.8-live';

  if (!apiKey || apiKey.length < 8) {
    return {
      available: false,
      mode: 'SIMULATION',
      model,
      message: 'GEMINI_API_KEY is not set on server; using Interactive Guided + Browser Speech Simulation mode.',
    };
  }

  try {
    const client = new GoogleGenAI({ apiKey, apiVersion: 'v1alpha' });
    const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const ephemeral = await client.authTokens.create({
      config: {
        uses: 2,
        expireTime,
      },
    });
    if (ephemeral?.name) {
      return {
        available: true,
        token: ephemeral.name,
        mode: 'EPHEMERAL_TOKEN',
        model,
      };
    }
  } catch (err) {
    console.warn('Gemini ephemeral token creation failed; falling back to simulation:', err instanceof Error ? err.message : String(err));
  }

  return {
    available: false,
    mode: 'SIMULATION',
    model,
    message: 'Ephemeral token unavailable; using Interactive Guided + Browser Speech Simulation mode.',
  };
}

export async function analyzeSkinAwarenessImage(params: {
  imageBase64?: string;
  selectedSkinType?: string;
}): Promise<{
  analysisMode: 'GEMINI_VISION' | 'SIMULATION';
  educationalObservations: AwarenessObservation[];
}> {
  const { imageBase64, selectedSkinType } = params;
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (apiKey && apiKey.length >= 8 && typeof imageBase64 === 'string' && imageBase64.length > 32) {
    try {
      const mimeMatch = imageBase64.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,/i);
      const mimeType = mimeMatch ? mimeMatch[1].replace('jpg', 'jpeg') : 'image/jpeg';
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are Julia, a warm and friendly non-medical skincare awareness advisor from Eva Cosmetics.
Analyze this transient facial photo ONLY for gentle, non-diagnostic cosmetic appearance observations (such as light T-zone shine, subtle dryness on cheeks, or tone dullness).
Reported skin type hint: ${selectedSkinType || 'UNKNOWN'}.
NEVER claim any medical diagnosis, disease, or dermatological condition.
Return ONLY valid JSON with key "educationalObservations" as an array of 2 objects, each with:
{ "zone": string, "observationEn": string (warm, gentle, reassuring), "observationAr": string (كلام مصري عامي دافي ومريح وودود مع نصيحة تجميلية بسيطة من غير مصطلحات طبية رسمية) }`;

      const result = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          { text: prompt },
          { inlineData: { mimeType, data: cleanBase64 } },
        ],
        config: {
          responseMimeType: 'application/json',
        },
      });

      const rawText = result.text || '';
      const parsed = JSON.parse(rawText);
      if (Array.isArray(parsed?.educationalObservations) && parsed.educationalObservations.length > 0) {
        return {
          analysisMode: 'GEMINI_VISION',
          educationalObservations: parsed.educationalObservations.slice(0, 3),
        };
      }
    } catch (err) {
      console.warn('Gemini Vision transient awareness fallback to simulation:', err instanceof Error ? err.message : String(err));
    }
  }

  return {
    analysisMode: 'SIMULATION',
    educationalObservations: [
      {
        zone: 'T-Zone (Forehead & Nose)',
        observationEn:
          selectedSkinType === 'OILY' || selectedSkinType === 'COMBINATION'
            ? 'Mild surface shine tendency — lightweight niacinamide & gel cleansing help maintain balance.'
            : 'Smooth surface appearance — gentle non-stripping hydration supports barrier comfort.',
        observationAr:
          selectedSkinType === 'OILY' || selectedSkinType === 'COMBINATION'
            ? 'ميل خفيف للمعان منطقة الـ T-Zone — الغسول اللطيف والنياسيناميد يساعدان على توازن الدهون.'
            : 'مظهر متوازن — التنظيف اللطيف والترطيب المستمر يدعمان نعومة الحاجز الواقي للبشرة.',
      },
      {
        zone: 'Cheeks & Under-Eye Contour',
        observationEn: 'Prioritize daily broad-spectrum SPF 50+ and antioxidant care to protect tone evenness.',
        observationAr: 'يُنصح بالالتزام بواقي شمس SPF 50+ يومياً ومضادات الأكسدة للحفاظ على نضارة وتوحد اللون.',
      },
    ],
  };
}
