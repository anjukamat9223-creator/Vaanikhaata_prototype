import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApprovalsUndoColumn } from './components/ApprovalsUndoColumn';
import { CounterHeader } from './components/CounterHeader';
import { CustomerHistoryModal } from './components/CustomerHistoryModal';
import { GroceryDoodleBackground } from './components/GroceryDoodleBackground';
import { LedgerInventoryColumn } from './components/LedgerInventoryColumn';
import { TraceDrawer } from './components/TraceDrawer';
import { VoiceCounterColumn } from './components/VoiceCounterColumn';
import { WhatsAppModal } from './components/WhatsAppModal';
import {
  INITIAL_APPROVALS,
  INITIAL_CUSTOMERS,
  INITIAL_INVENTORY,
  INITIAL_TODAY_SALES,
  INITIAL_TRACE_STEPS,
  INITIAL_UNDO_ENTRIES,
  OTHER_RECEIVABLES_BASE,
  PRESET_COMMANDS,
} from './data/initialState';
import type {
  CustomerAccount,
  IntentType,
  InventoryItem,
  LanguageMode,
  OwnerApprovalItem,
  ParsedLineItem,
  PendingVoiceCommand,
  TraceStep,
  Transaction,
  UndoEntry,
} from './types';

function currentClockTime(): string {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

function makeTransaction(
  type: Transaction['type'],
  amount: number,
  description: string,
  balanceAfter: number
): Transaction {
  return {
    id: `txn-${Date.now()}-${Math.round(Math.random() * 1000)}`,
    type,
    amount,
    description,
    timestamp: 'Just now',
    balanceAfter,
  };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio recording'));
    reader.readAsDataURL(blob);
  });
}

export default function App() {
  const [languageMode, setLanguageMode] = useState<LanguageMode>('hinglish');
  const [todaySales, setTodaySales] = useState<number>(INITIAL_TODAY_SALES);
  const [customers, setCustomers] = useState<CustomerAccount[]>(INITIAL_CUSTOMERS);
  const [inventory, setInventory] = useState<InventoryItem[]>(INITIAL_INVENTORY);
  const [approvals, setApprovals] = useState<OwnerApprovalItem[]>(INITIAL_APPROVALS);
  const [approvedPoSkus, setApprovedPoSkus] = useState<Record<string, boolean>>({});
  const [undoEntries, setUndoEntries] = useState<UndoEntry[]>(INITIAL_UNDO_ENTRIES);
  const [traceSteps, setTraceSteps] = useState<TraceStep[]>(INITIAL_TRACE_STEPS);

  const [pendingCommand, setPendingCommand] = useState<PendingVoiceCommand>(() => ({
    id: 'cmd-initial',
    ...PRESET_COMMANDS.hinglish.udhaar,
    committed: false,
  }));

  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [noiseDb, setNoiseDb] = useState(64);
  const [meterLevel, setMeterLevel] = useState(7);
  const [micError, setMicError] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const [isTraceOpen, setIsTraceOpen] = useState(false);
  const [whatsAppCustomer, setWhatsAppCustomer] = useState<CustomerAccount | null>(null);
  const [historyCustomerId, setHistoryCustomerId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const spaceHoldActiveRef = useRef(false);
  // Currently-playing read-back <audio> element (real Gemini TTS path), tracked so a
  // new mic press can interrupt it mid-sentence (true barge-in), not just overlap it.
  const audioPlaybackRef = useRef<HTMLAudioElement | null>(null);
  // Client-side Web Speech API transcript, captured in parallel with the audio
  // recording. Used as a fallback transcript when Gemini's audio transcription
  // is unavailable (no key / billing / network) so the app never dead-ends.
  const recognizedTextRef = useRef('');
  // The reason the Web Speech API fallback itself failed (e.g. "network",
  // "not-allowed", "no-speech"), so a total failure (Gemini AND the browser's own
  // recognizer both came up empty) can show a specific, diagnosable message instead
  // of a generic "no speech captured" error.
  const speechErrorRef = useRef<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const speechRecognitionRef = useRef<any>(null);

  // Street-noise simulator: a separate Web Audio graph (independent of the mic
  // recording path) that plays synthetic traffic rumble + crowd-murmur noise
  // through the speakers, for demonstrating counter-noise resilience live.
  const [isStreetNoiseOn, setIsStreetNoiseOn] = useState(false);
  const noiseCtxRef = useRef<AudioContext | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const noiseNodesRef = useRef<any[]>([]);

  const stopStreetNoise = useCallback(() => {
    noiseNodesRef.current.forEach((node) => {
      try {
        if (typeof node.stop === 'function') node.stop();
        node.disconnect();
      } catch {
        /* already stopped/disconnected */
      }
    });
    noiseNodesRef.current = [];
    if (noiseCtxRef.current) {
      noiseCtxRef.current.close().catch(() => {});
      noiseCtxRef.current = null;
    }
  }, []);

  const startStreetNoise = useCallback(() => {
    const AudioCtxImpl = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtxImpl();
    noiseCtxRef.current = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.2;
    master.connect(ctx.destination);

    const bufferSize = 2 * ctx.sampleRate;

    // Street/traffic rumble: brown noise (integrated white noise) through a lowpass filter.
    const rumbleBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const rumbleData = rumbleBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      rumbleData[i] = lastOut * 3.5;
    }
    const rumbleSource = ctx.createBufferSource();
    rumbleSource.buffer = rumbleBuffer;
    rumbleSource.loop = true;
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 400;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.6;
    rumbleSource.connect(rumbleFilter).connect(rumbleGain).connect(master);
    rumbleSource.start(0);
    noiseNodesRef.current.push(rumbleSource);

    // Crowd murmur: several band-pass-filtered noise "voices" with slow LFO-modulated
    // volume, layered together, to evoke indistinct background chatter at a counter.
    const voiceCount = 5;
    for (let v = 0; v < voiceCount; v++) {
      const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.playbackRate.value = 0.8 + Math.random() * 0.5;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 300 + Math.random() * 1200;
      bandpass.Q.value = 1.5 + Math.random();

      const voiceGain = ctx.createGain();
      voiceGain.gain.value = 0.05;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.15 + Math.random() * 0.4;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.04;
      lfo.connect(lfoGain).connect(voiceGain.gain);
      lfo.start(0);

      src.connect(bandpass).connect(voiceGain).connect(master);
      src.start(0);

      noiseNodesRef.current.push(src, lfo);
    }
  }, []);

  const handleToggleStreetNoise = useCallback(() => {
    setIsStreetNoiseOn((prev) => {
      const next = !prev;
      if (next) startStreetNoise();
      else stopStreetNoise();
      return next;
    });
  }, [startStreetNoise, stopStreetNoise]);

  useEffect(() => stopStreetNoise, [stopStreetNoise]);

  const totalReceivable = useMemo(
    () => OTHER_RECEIVABLES_BASE + customers.reduce((sum, c) => sum + c.balance, 0),
    [customers]
  );
  const historyCustomer = useMemo(
    () => customers.find((c) => c.id === historyCustomerId) ?? null,
    [customers, historyCustomerId]
  );

  // Tick 5-Minute Undo countdowns every second
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setUndoEntries((prev) =>
        prev.map((entry) =>
          entry.reverted || entry.remainingSeconds <= 0
            ? entry
            : { ...entry, remainingSeconds: entry.remainingSeconds - 1 }
        )
      );
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const appendTraceSteps = useCallback(
    (newSteps: Array<Omit<TraceStep, 'id' | 'stepNumber'>>) => {
      setTraceSteps((prev) => {
        let nextNum = prev.length + 1;
        const additions: TraceStep[] = newSteps.map((s) => ({
          ...s,
          id: `trace-${Date.now()}-${nextNum}`,
          stepNumber: nextNum++,
        }));
        return [...prev, ...additions];
      });
    },
    []
  );

  const callVoiceParseApi = useCallback(
    async (payload: { audioBase64?: string; mimeType?: string; text?: string }) => {
      setIsProcessing(true);
      setParseError(null);

      try {
        const response = await fetch('/api/voice/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            languageMode,
            todaySales,
            customers: customers.map((c) => ({
              id: c.id,
              name: c.name,
              balance: c.balance,
              limit: c.limit,
            })),
            inventory: inventory.map((i) => ({
              sku: i.sku,
              name: i.name,
              aliases: i.aliases,
              stock: i.stock,
              minThreshold: i.minThreshold,
              unitPrice: i.unitPrice,
              unitLabel: i.unitLabel,
              supplier: i.supplier,
            })),
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Voice parsing failed');
        }

        const parsed = data.parsed as {
          intent: IntentType;
          customerId: string;
          customerName: string;
          amount: number;
          items: ParsedLineItem[];
          confidence: number;
          detectedLang: string;
          summaryBadge: string;
          readbackText: string;
        };

        const locale = languageMode === 'kanglish' ? 'kn-IN' : 'hi-IN';
        const confidence = typeof parsed.confidence === 'number' ? parsed.confidence : 0.92;
        const transcriptQuoted = `“${String(data.transcript).replace(/^[“"]|[”"]$/g, '')}”`;
        const readbackQuoted = `“${String(parsed.readbackText).replace(/^[“"]|[”"]$/g, '')}”`;

        setPendingCommand({
          id: `cmd-${Date.now()}`,
          locale,
          timestamp: currentClockTime(),
          confidence,
          transcript: transcriptQuoted,
          readbackText: readbackQuoted,
          summaryBadge: parsed.summaryBadge || (parsed.amount > 0 ? `+₹${parsed.amount}` : 'Checked'),
          intent: parsed.intent || 'unknown',
          customerId: parsed.customerId || '',
          customerName: parsed.customerName || '',
          amount: Number(parsed.amount) || 0,
          items: Array.isArray(parsed.items) ? parsed.items : [],
          committed: false,
        });

        const traceAdditions: Array<Omit<TraceStep, 'id' | 'stepNumber'>> = [];
        const engines = (data.engines ?? {}) as { transcribe?: string; parse?: string };
        if (data.timings?.transcribeMs > 0) {
          traceAdditions.push({
            toolName: `asr.transcribe_bilingual [${engines.transcribe === 'gemini' ? 'gemini' : 'client-web-speech'}]`,
            durationMs: data.timings.transcribeMs,
            status: 'OK',
            payload: `lang: "${parsed.detectedLang || locale}", conf: ${confidence.toFixed(2)}, text: ${JSON.stringify(data.transcript)}`,
            tone: 'neutral',
          });
        }
        traceAdditions.push({
          toolName: `nlu.parse_kirana_intent [${engines.parse === 'gemini' ? 'gemini-4-hydrogen' : 'local-fallback'}]`,
          durationMs: data.timings?.parseMs || 110,
          status: 'OK',
          payload: `intent: "${parsed.intent}", customer: "${parsed.customerName || 'none'}", amount: ${parsed.amount || 0}`,
          tone: 'neutral',
        });

        appendTraceSteps(traceAdditions);
      } catch (err) {
        let message = err instanceof Error ? err.message : 'Unable to parse command';
        // If the server's generic "no speech captured" error coincides with a known
        // Web Speech API failure reason, append that diagnosis — otherwise this just
        // looks like a dead end with no clue what actually went wrong.
        if (message.startsWith('No speech or command text was captured') && speechErrorRef.current) {
          const hint: Record<string, string> = {
            network: "the browser's speech recognizer couldn't reach Google's servers (likely blocked by a network/firewall/proxy)",
            'not-allowed': 'microphone permission was denied for speech recognition',
            'no-speech': 'no speech was detected — try speaking louder or closer to the mic',
            'audio-capture': 'no microphone was found',
          };
          message += ` (Diagnosis: ${hint[speechErrorRef.current] || `speech recognition failed — ${speechErrorRef.current}`}.)`;
          speechErrorRef.current = null;
        }
        setParseError(message);
        appendTraceSteps([
          {
            toolName: 'nlu.parse_kirana_intent',
            durationMs: 0,
            status: 'ERROR',
            payload: message,
            tone: 'error',
          },
        ]);
      } finally {
        setIsProcessing(false);
      }
    },
    [appendTraceSteps, customers, inventory, languageMode, todaySales]
  );

  const stopAudioMeter = useCallback(() => {
    if (meterFrameRef.current !== null) {
      cancelAnimationFrame(meterFrameRef.current);
      meterFrameRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setNoiseDb(64);
    setMeterLevel(7);
  }, []);

  const stopListening = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {
        /* already stopped */
      }
    }
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      stopAudioMeter();
    }
    setIsListening(false);
  }, [stopAudioMeter]);

  // True barge-in: if the agent is mid-speech (either real Gemini TTS audio or the
  // browser speechSynthesis fallback) when the user starts talking again, stop it
  // immediately rather than letting it play over/after the new input.
  const interruptAgentSpeech = useCallback(() => {
    let interrupted = false;
    if (window.speechSynthesis?.speaking) {
      window.speechSynthesis.cancel();
      interrupted = true;
    }
    if (audioPlaybackRef.current && !audioPlaybackRef.current.paused) {
      audioPlaybackRef.current.pause();
      audioPlaybackRef.current.currentTime = 0;
      interrupted = true;
    }
    if (interrupted) {
      setIsPlayingAudio(false);
      appendTraceSteps([
        {
          toolName: 'voice.barge_in',
          durationMs: 4,
          status: 'OK',
          payload: 'Agent speech interrupted mid-sentence by new user input (live barge-in)',
          tone: 'warning',
        },
      ]);
    }
  }, [appendTraceSteps]);

  const startListening = useCallback(async () => {
    if (isListening || isProcessing) return;
    setMicError(null);
    setParseError(null);
    recognizedTextRef.current = '';
    speechErrorRef.current = null;
    interruptAgentSpeech();

    // Best-effort parallel transcript via the browser's own Web Speech API.
    // This is what lets the app work with zero Gemini dependency: if server-side
    // transcription is unavailable, this text is used instead.
    const SpeechRecognitionImpl =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognitionImpl) {
      try {
        const recognition = new SpeechRecognitionImpl();
        // Deliberately en-IN (not hi-IN/kn-IN): Chrome's hi-IN/kn-IN engines transcribe
        // in Devanagari/Kannada script, which breaks all of our Latin-script keyword and
        // name matching below. en-IN reliably romanizes Hinglish/Kanglish speech instead.
        recognition.lang = 'en-IN';
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onresult = (event: any) => {
          let finalText = '';
          for (let i = 0; i < event.results.length; i++) {
            finalText += event.results[i][0].transcript + ' ';
          }
          recognizedTextRef.current = finalText.trim();
        };
        recognition.onerror = (event: any) => {
          // Surface the reason instead of silently swallowing it — "network" in
          // particular means Chrome couldn't reach Google's speech servers at all
          // (common on corporate networks with TLS-inspecting proxies), which is
          // worth distinguishing from "no-speech" (mic fine, nothing was said) or
          // "not-allowed" (permission denied).
          speechErrorRef.current = event?.error || 'unknown';
        };
        recognition.start();
        speechRecognitionRef.current = recognition;
      } catch {
        speechRecognitionRef.current = null;
      }
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError('Microphone capture is not supported in this browser — type a command below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const audioCtx = new AudioContext();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tickMeter = () => {
        analyser.getByteTimeDomainData(dataArray);
        let sumSquares = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const centered = (dataArray[i] - 128) / 128;
          sumSquares += centered * centered;
        }
        const rms = Math.sqrt(sumSquares / dataArray.length);
        const estimatedDb = Math.min(92, Math.max(48, Math.round(52 + rms * 95)));
        const level = Math.min(10, Math.max(2, Math.round((estimatedDb - 46) / 4.2)));
        setNoiseDb(estimatedDb);
        setMeterLevel(level);
        meterFrameRef.current = requestAnimationFrame(tickMeter);
      };
      meterFrameRef.current = requestAnimationFrame(tickMeter);

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        stopAudioMeter();
        if (speechRecognitionRef.current) {
          try {
            speechRecognitionRef.current.stop();
          } catch {
            /* already stopped */
          }
          speechRecognitionRef.current = null;
        }
        const fallbackText = recognizedTextRef.current;
        if (blob.size < 400 && !fallbackText) {
          setMicError('Recording was too short. Hold Space or tap again and speak clearly.');
          return;
        }
        const audioBase64 = blob.size >= 400 ? await blobToBase64(blob) : undefined;
        await callVoiceParseApi({ audioBase64, mimeType, text: fallbackText });
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
    } catch {
      stopAudioMeter();
      setMicError('Microphone permission unavailable — type a command below or use Try presets.');
      setIsListening(false);
    }
  }, [callVoiceParseApi, interruptAgentSpeech, isListening, isProcessing, languageMode, stopAudioMeter]);

  const handleToggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      void startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Hold Spacebar for Push-to-Talk when focus is not inside an editable input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'button' || isTraceOpen || whatsAppCustomer) {
        return;
      }
      e.preventDefault();
      spaceHoldActiveRef.current = true;
      void startListening();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !spaceHoldActiveRef.current) return;
      e.preventDefault();
      spaceHoldActiveRef.current = false;
      stopListening();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isTraceOpen, startListening, stopListening, whatsAppCustomer]);

  const handleChangeLanguage = (mode: LanguageMode) => {
    setLanguageMode(mode);
    setParseError(null);
    setPendingCommand({
      id: `cmd-${Date.now()}`,
      ...PRESET_COMMANDS[mode].udhaar,
      committed: false,
    });
  };

  const handleSelectPreset = (presetKey: 'udhaar' | 'stock' | 'summary') => {
    setParseError(null);
    setMicError(null);
    setPendingCommand({
      id: `cmd-${Date.now()}`,
      ...PRESET_COMMANDS[languageMode][presetKey],
      timestamp: currentClockTime(),
      committed: false,
    });
  };

  const speakWithBrowserTts = useCallback(
    (text: string) => {
      if (!('speechSynthesis' in window)) {
        setIsPlayingAudio(false);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = languageMode === 'kanglish' ? 'kn-IN' : 'hi-IN';
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find((v) =>
        v.lang?.toLowerCase().startsWith(languageMode === 'kanglish' ? 'kn' : 'hi')
      );
      if (preferredVoice) utterance.voice = preferredVoice;
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);
      window.speechSynthesis.cancel(); // barge-in: stop anything currently speaking first
      window.speechSynthesis.speak(utterance);
    },
    [languageMode]
  );

  const handlePlayReadback = async () => {
    setParseError(null);
    setIsPlayingAudio(true);
    const cleanText = pendingCommand.readbackText.replace(/^[“"]|[”"]$/g, '');
    try {
      const response = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, languageMode }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate spoken read-back');
      }
      if (data.fallback || !data.audioBase64) {
        speakWithBrowserTts(cleanText);
        return;
      }
      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      audioPlaybackRef.current = audio;
      audio.onended = () => {
        setIsPlayingAudio(false);
        audioPlaybackRef.current = null;
      };
      audio.onerror = () => {
        audioPlaybackRef.current = null;
        speakWithBrowserTts(cleanText);
      };
      await audio.play();
    } catch {
      // Network/server error reaching the TTS endpoint — still speak locally rather than failing silently.
      speakWithBrowserTts(cleanText);
    }
  };

  const handleConfirmCommand = () => {
    if (pendingCommand.committed) return;

    const { intent, customerId, customerName, amount, items } = pendingCommand;
    const itemsDesc = items.map((i) => `${i.qty} ${i.name}`).join(', ');
    const newTraceItems: Array<Omit<TraceStep, 'id' | 'stepNumber'>> = [];

    if (intent === 'check_stock') {
      setPendingCommand((prev) => ({ ...prev, committed: true }));
      newTraceItems.push({
        toolName: 'inventory.queue_po_check',
        durationMs: 19,
        status: 'REORDER_QUEUED',
        payload: `items: ${items.map((i) => i.sku).join(', ') || 'BISCUIT-200G'}, status: "awaiting_owner_signoff"`,
        tone: 'warning',
      });
      appendTraceSteps(newTraceItems);
      return;
    }

    if (intent === 'daily_summary') {
      setPendingCommand((prev) => ({ ...prev, committed: true }));
      const totalOutstanding = customers.reduce((sum, c) => sum + c.balance, 0);
      const breachCount = customers.filter((c) => c.balance > c.limit).length;
      const lowStockCount = inventory.filter((i) => i.stock < i.minThreshold).length;
      newTraceItems.push({
        toolName: 'analytics.daily_summary_report',
        durationMs: 28,
        status: 'OK',
        payload: `today_sales: ₹${todaySales}, outstanding_udhaar: ₹${totalOutstanding}, breaches: ${breachCount}, low_stock_skus: ${lowStockCount}`,
        tone: 'neutral',
      });
      appendTraceSteps(newTraceItems);
      return;
    }

    const itemDeltas: Array<{ sku: string; qtyDelta: number }> = [];
    if (items.length > 0 && (intent === 'add_udhaar' || intent === 'cash_sale')) {
      setInventory((prev) =>
        prev.map((skuItem) => {
          const matched = items.find((it) => it.sku === skuItem.sku);
          if (!matched) return skuItem;
          const nextStock = Math.max(0, skuItem.stock - matched.qty);
          itemDeltas.push({ sku: skuItem.sku, qtyDelta: matched.qty });

          if (nextStock < skuItem.minThreshold) {
            newTraceItems.push({
              toolName: 'inventory.decrement_and_check',
              durationMs: 26,
              status: 'REORDER_QUEUED',
              payload: `sku: "${skuItem.sku}", remaining: ${nextStock}, threshold: ${skuItem.minThreshold}`,
              tone: 'warning',
            });
          }
          return { ...skuItem, stock: nextStock };
        })
      );
    }

    if (intent === 'add_udhaar' && (amount > 0 || (customerName && !customerId))) {
      let resolvedCustomerId = customerId;
      let resolvedName = customerName || 'Walk-in Khata';
      let willBreach = false;
      let nextBal = 0;
      let cap = 2000; // default credit limit for a brand-new customer
      let wasNewCustomer = false;

      setCustomers((prev) => {
        const existing = prev.find(
          (c) => c.id === customerId || c.name.toLowerCase() === resolvedName.toLowerCase()
        );
        if (existing) {
          resolvedCustomerId = existing.id;
          resolvedName = existing.name;
          nextBal = existing.balance + amount;
          cap = existing.limit;
          willBreach = nextBal > existing.limit;
          const txn = makeTransaction(
            'credit',
            amount,
            itemsDesc || 'Udhaar added',
            nextBal
          );
          return prev.map((c) =>
            c.id === existing.id
              ? { ...c, balance: nextBal, featured: true, transactions: [...c.transactions, txn] }
              : c
          );
        }
        resolvedCustomerId = `cust_${Date.now()}`;
        nextBal = amount;
        willBreach = nextBal > cap;
        wasNewCustomer = true;
        const openedTxn = makeTransaction('account_opened', 0, 'Account opened', 0);
        const initialTxns =
          amount > 0
            ? [openedTxn, makeTransaction('credit', amount, itemsDesc || 'Udhaar added', amount)]
            : [openedTxn];
        return [
          ...prev,
          {
            id: resolvedCustomerId,
            name: resolvedName,
            balance: amount,
            limit: cap,
            lastPaidLabel: 'Added today',
            phone: '+91 98000 00000',
            featured: true,
            transactions: initialTxns,
          },
        ];
      });

      if (amount > 0) {
        setTodaySales((prev) => prev + amount);
      }

      setUndoEntries((prev) => [
        {
          id: `undo-${Date.now()}`,
          title:
            amount > 0
              ? `${resolvedName} · +₹${amount.toLocaleString('en-IN')} Udhaar`
              : `${resolvedName} · New Account Created`,
          remainingSeconds: 300,
          reverted: false,
          undoPayload: {
            salesDelta: -amount,
            customerId: resolvedCustomerId,
            balanceDelta: -amount,
            itemDeltas,
          },
        },
        ...prev,
      ]);

      newTraceItems.push({
        toolName: wasNewCustomer ? 'udhaar.create_customer' : 'udhaar.commit_entry',
        durationMs: 22,
        status: willBreach ? 'APPROVAL_PAUSED' : 'PASS',
        payload: wasNewCustomer
          ? `customer: "${resolvedName}", new_account: true, opening_balance: ${nextBal}, limit: ${cap}`
          : `customer: "${resolvedName}", delta: +${amount}, new_balance: ${nextBal}, limit: ${cap}`,
        tone: willBreach ? 'warning' : 'neutral',
      });

      if (willBreach) {
        setApprovals((prev) => {
          const alreadyHas = prev.some(
            (a) => a.status === 'pending' && a.customerId === resolvedCustomerId
          );
          if (alreadyHas) return prev;
          return [
            {
              id: `approval-${Date.now()}`,
              type: 'limit_override',
              title: `Limit Override: ${resolvedName}`,
              subtitle: `Allow +₹500 grace above ₹${cap.toLocaleString('en-IN')} cap`,
              holdLabel: 'Decline',
              approveLabel: 'Grant Grace',
              status: 'pending',
              customerId: resolvedCustomerId,
              graceAmount: 500,
            },
            ...prev,
          ];
        });
      }
    } else if (intent === 'record_payment' && amount > 0) {
      let resolvedCustomerId = customerId;
      let resolvedName = customerName || 'Customer';

      setCustomers((prev) => {
        const existing = prev.find(
          (c) => c.id === customerId || c.name.toLowerCase() === resolvedName.toLowerCase()
        );
        if (!existing) return prev;
        resolvedCustomerId = existing.id;
        resolvedName = existing.name;
        const newBalance = Math.max(0, existing.balance - amount);
        const txn = makeTransaction('payment', amount, 'Payment received', newBalance);
        return prev.map((c) =>
          c.id === existing.id
            ? {
                ...c,
                balance: newBalance,
                lastPaidLabel: 'Paid just now',
                transactions: [...c.transactions, txn],
              }
            : c
        );
      });

      setUndoEntries((prev) => [
        {
          id: `undo-${Date.now()}`,
          title: `${resolvedName} · -₹${amount.toLocaleString('en-IN')} Paid`,
          remainingSeconds: 300,
          reverted: false,
          undoPayload: {
            salesDelta: 0,
            customerId: resolvedCustomerId,
            balanceDelta: amount,
          },
        },
        ...prev,
      ]);

      newTraceItems.push({
        toolName: 'udhaar.record_payment',
        durationMs: 21,
        status: 'OK',
        payload: `customer: "${resolvedName}", payment: ₹${amount}`,
        tone: 'neutral',
      });
    } else if (intent === 'cash_sale' && amount > 0) {
      setTodaySales((prev) => prev + amount);
      setUndoEntries((prev) => [
        {
          id: `undo-${Date.now()}`,
          title: `Cash Sale · +₹${amount.toLocaleString('en-IN')}`,
          remainingSeconds: 300,
          reverted: false,
          undoPayload: {
            salesDelta: -amount,
            itemDeltas,
          },
        },
        ...prev,
      ]);
      newTraceItems.push({
        toolName: 'pos.commit_cash_sale',
        durationMs: 18,
        status: 'OK',
        payload: `amount: ₹${amount}, items: ${items.length}`,
        tone: 'neutral',
      });
    }

    setPendingCommand((prev) => ({ ...prev, committed: true }));
    if (newTraceItems.length > 0) {
      appendTraceSteps(newTraceItems);
    }
  };

  const handleApproveItem = (id: string) => {
    const target = approvals.find((a) => a.id === id);
    if (!target || target.status !== 'pending') return;

    setApprovals((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'approved' } : a))
    );

    if (target.type === 'dispatch_po' && target.sku) {
      setApprovedPoSkus((prev) => ({ ...prev, [target.sku!]: true }));
      appendTraceSteps([
        {
          toolName: 'po.owner_approved_dispatch',
          durationMs: 16,
          status: 'OK',
          payload: `sku: "${target.sku}", qty: ${target.poQty ?? 24}, status: "dispatched_to_supplier"`,
          tone: 'neutral',
        },
      ]);
    } else if (target.type === 'limit_override' && target.customerId) {
      const grace = target.graceAmount ?? 500;
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === target.customerId ? { ...c, limit: c.limit + grace } : c
        )
      );
      appendTraceSteps([
        {
          toolName: 'udhaar.owner_grace_override',
          durationMs: 14,
          status: 'PASS',
          payload: `customer_id: "${target.customerId}", grace_added: +₹${grace}`,
          tone: 'neutral',
        },
      ]);
    }
  };

  const handleHoldItem = (id: string) => {
    const target = approvals.find((a) => a.id === id);
    if (!target || target.status !== 'pending') return;

    setApprovals((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'held' } : a))
    );
    appendTraceSteps([
      {
        toolName: 'approval.owner_held',
        durationMs: 11,
        status: 'APPROVAL_PAUSED',
        payload: `approval_id: "${id}", action: "${target.title}"`,
        tone: 'warning',
      },
    ]);
  };

  const handleUndoEntry = (id: string) => {
    const target = undoEntries.find((u) => u.id === id);
    if (!target || target.reverted || target.remainingSeconds <= 0) return;

    const { salesDelta, customerId, balanceDelta, itemDeltas } = target.undoPayload;

    if (salesDelta !== 0) {
      setTodaySales((prev) => Math.max(0, prev + salesDelta));
    }

    if (customerId && balanceDelta) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === customerId ? { ...c, balance: Math.max(0, c.balance + balanceDelta) } : c
        )
      );
    }

    if (itemDeltas && itemDeltas.length > 0) {
      setInventory((prev) =>
        prev.map((skuItem) => {
          const match = itemDeltas.find((d) => d.sku === skuItem.sku);
          if (!match) return skuItem;
          return { ...skuItem, stock: Math.max(0, skuItem.stock + match.qtyDelta) };
        })
      );
    }

    setUndoEntries((prev) =>
      prev.map((u) => (u.id === id ? { ...u, reverted: true } : u))
    );

    appendTraceSteps([
      {
        toolName: 'tx.revert_within_window',
        durationMs: 15,
        status: 'REVERTED',
        payload: `undo_id: "${id}", reverted: "${target.title}"`,
        tone: 'neutral',
      },
    ]);
  };

  const handleWhatsAppSent = (customer: CustomerAccount) => {
    appendTraceSteps([
      {
        toolName: 'notify.whatsapp_khata_reminder',
        durationMs: 12,
        status: 'OK',
        payload: `customer: "${customer.name}", phone: "${customer.phone}", balance: ₹${customer.balance}`,
        tone: 'neutral',
      },
    ]);
  };

  const handleBalanceCheckSimulated = (customer: CustomerAccount) => {
    appendTraceSteps([
      {
        toolName: 'notify.whatsapp_balance_autoreply',
        durationMs: 9,
        status: 'OK',
        payload: `customer: "${customer.name}", phone: "${customer.phone}", auto_replied_balance: ₹${customer.balance}`,
        tone: 'neutral',
      },
    ]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-light-surface-container-low to-light-surface text-light-on-surface">
      <GroceryDoodleBackground />
      <CounterHeader
        todaySales={todaySales}
        traceCount={traceSteps.length}
        onOpenTrace={() => setIsTraceOpen(true)}
        isNoiseOn={isStreetNoiseOn}
        onToggleNoise={handleToggleStreetNoise}
      />

      <main className="relative z-[1] flex-1 max-w-7xl w-full mx-auto px-gutter-lg py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
        <VoiceCounterColumn
          languageMode={languageMode}
          onChangeLanguage={handleChangeLanguage}
          isListening={isListening}
          isProcessing={isProcessing}
          noiseDb={noiseDb}
          meterLevel={meterLevel}
          micError={micError}
          parseError={parseError}
          onToggleListening={handleToggleListening}
          onSelectPreset={handleSelectPreset}
          onSubmitTextCommand={(text) => {
            interruptAgentSpeech();
            return callVoiceParseApi({ text });
          }}
          pendingCommand={pendingCommand}
          onConfirmCommand={handleConfirmCommand}
          onPlayReadback={handlePlayReadback}
          isPlayingAudio={isPlayingAudio}
        />

        <LedgerInventoryColumn
          customers={customers}
          totalReceivable={totalReceivable}
          inventory={inventory}
          approvedPoSkus={approvedPoSkus}
          onOpenWhatsApp={(customer) => setWhatsAppCustomer(customer)}
          onSelectCustomer={(customer) => setHistoryCustomerId(customer.id)}
        />

        <ApprovalsUndoColumn
          approvals={approvals}
          onApproveItem={handleApproveItem}
          onHoldItem={handleHoldItem}
          undoEntries={undoEntries}
          onUndoEntry={handleUndoEntry}
          onOpenTrace={() => setIsTraceOpen(true)}
        />
      </main>

      <TraceDrawer
        open={isTraceOpen}
        steps={traceSteps}
        onClose={() => setIsTraceOpen(false)}
      />

      <WhatsAppModal
        customer={whatsAppCustomer}
        languageMode={languageMode}
        onClose={() => setWhatsAppCustomer(null)}
        onSent={handleWhatsAppSent}
        onBalanceCheckSimulated={handleBalanceCheckSimulated}
      />

      <CustomerHistoryModal
        customer={historyCustomer}
        onClose={() => setHistoryCustomerId(null)}
      />
    </div>
  );
}
