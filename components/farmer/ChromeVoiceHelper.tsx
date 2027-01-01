"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, MicOff, X, ArrowRight } from "lucide-react";

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

interface ParsedSuggestion {
  titleHi: string;
  detailHi: string;
  href: string;
}

/**
 * Pure client-side Hindi/English dairy intent matcher (zero paid AI APIs).
 */
function parseHindiCommand(text: string): ParsedSuggestion {
  const lower = text.toLowerCase();
  if (/(दूध|milk|लीटर|litre|liter)/.test(lower) && /(ग्राहक|customer|राम|दिया|deliver)/.test(lower)) {
    return {
      titleHi: "ग्राहक को दूध डिलीवरी",
      detailHi: `सुना गया: "${text}" — कृपया ग्राहक पेज पर जानकारी देखकर सेव करें।`,
      href: "/farmer/customers"
    };
  }
  if (/(दूध|milk|लीटर|litre|liter|सुबह|शाम)/.test(lower)) {
    return {
      titleHi: "दूध रिकॉर्ड जोड़ें",
      detailHi: `सुना गया: "${text}" — दूध रिकॉर्ड पेज खोलकर मात्रा कन्फर्म करें।`,
      href: "/farmer/milk"
    };
  }
  if (/(खर्च|चारा|दाना|दवा|बिजली|बिल|रुपये|आमदनी|पैसा|expense|income|feed)/.test(lower)) {
    return {
      titleHi: "आमदनी / खर्च दर्ज करें",
      detailHi: `सुना गया: "${text}" — हिसाब पेज पर सही राशि देखकर सेव करें।`,
      href: "/farmer/accounts"
    };
  }
  if (/(टीका|बीमार|दवाई|डॉक्टर|स्वास्थ्य|vaccine|health)/.test(lower)) {
    return {
      titleHi: "स्वास्थ्य और टीकाकरण",
      detailHi: `सुना गया: "${text}" — स्वास्थ्य पेज खोलें।`,
      href: "/farmer/operations"
    };
  }
  if (/(गाय|भैंस|बछिया|बछड़ा|पशु|cow|buffalo|calf)/.test(lower)) {
    return {
      titleHi: "मेरे पशु",
      detailHi: `सुना गया: "${text}" — पशु सूची पेज खोलें।`,
      href: "/farmer/animals"
    };
  }
  return {
    titleHi: "सुना गया संदेश",
    detailHi: `"${text}" — कृपया सही पेज चुनकर जानकारी दर्ज करें।`,
    href: "/farmer/dashboard"
  };
}

/**
 * STRICTLY Chrome-only Hindi voice assistant (uses browser's free Web Speech API).
 * Renders NOTHING on Firefox, Safari, Edge, Opera, or browsers without SpeechRecognition.
 */
export function ChromeVoiceHelper({ isHi }: { isHi: boolean }) {
  const router = useRouter();
  const [isChromeSupported, setIsChromeSupported] = useState(false);
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [suggestion, setSuggestion] = useState<ParsedSuggestion | null>(null);

  useEffect(() => {
    const ua = navigator.userAgent || "";
    const isEdge = /Edg\//.test(ua);
    const isOpera = /OPR\//.test(ua);
    const isBrave = Boolean((navigator as unknown as { brave?: unknown }).brave);
    const isChrome = (/Chrome\//.test(ua) || /CriOS\//.test(ua)) && !isEdge && !isOpera && !isBrave;
    const hasSpeech = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    setIsChromeSupported(isChrome && hasSpeech);
  }, []);

  if (!isChromeSupported) {
    return null;
  }

  function startListening() {
    const SpeechCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechCtor) return;
    setTranscript("");
    setSuggestion(null);
    const rec = new SpeechCtor();
    rec.lang = "hi-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() || "";
      setTranscript(spoken);
      if (spoken) {
        setSuggestion(parseHindiCommand(spoken));
      }
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 z-50 flex h-12 items-center gap-2 rounded-full bg-[#176b43] px-4 text-sm font-bold text-white shadow-lg transition hover:bg-[#115333] md:bottom-6 md:right-6"
        aria-label={isHi ? "हिंदी बोलकर सहायक" : "Hindi Voice Helper"}
      >
        <Mic size={18} />
        <span>{isHi ? "बोलकर पूछें" : "Voice"}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div className="card w-full max-w-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black">
                {isHi ? "हिंदी वॉइस सहायक (Chrome)" : "Hindi Voice Helper (Chrome)"}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 hover:bg-[#eff5f0]"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <p className="muted text-xs">
              {isHi
                ? 'उदाहरण बोलें: "10 लीटर दूध", "500 रुपये चारा खर्च", या "राम को दूध दिया"।'
                : 'Try saying in Hindi: "10 लीटर दूध", "500 रुपये चारा खर्च", etc.'}
            </p>

            <button
              type="button"
              onClick={startListening}
              disabled={listening}
              className={`btn w-full gap-2 ${listening ? "bg-red-700 text-white" : "btn-primary"}`}
            >
              {listening ? <MicOff size={18} /> : <Mic size={18} />}
              <span>
                {listening
                  ? isHi ? "सुन रहा है... बोलिए" : "Listening..."
                  : isHi ? "माइक दबाकर बोलें" : "Tap to Speak"}
              </span>
            </button>

            {transcript && (
              <div className="rounded-xl bg-[#f4f8f4] p-3 text-sm">
                <p className="muted text-xs font-semibold">{isHi ? "आपने कहा:" : "You said:"}</p>
                <p className="mt-0.5 font-bold">“{transcript}”</p>
              </div>
            )}

            {suggestion && (
              <div className="space-y-2 rounded-xl border border-[#c8e0d1] bg-[#eff7f2] p-3">
                <p className="font-extrabold text-sm text-[#115333]">{suggestion.titleHi}</p>
                <p className="text-xs text-[#244434]">{suggestion.detailHi}</p>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push(suggestion.href);
                  }}
                  className="btn btn-primary min-h-[40px] w-full gap-1.5 text-sm"
                >
                  <span>{isHi ? "उस पेज पर जाएं" : "Open Page"}</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
