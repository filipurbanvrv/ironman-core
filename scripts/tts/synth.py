# Česká řeč offline přes espeak-ng (knihovna z balíčku espeakng-loader) -> WAV
import ctypes, wave, sys, espeakng_loader as E
lib = ctypes.CDLL(E.get_library_path())
SYNTH_CB = ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)
buf = bytearray()
@SYNTH_CB
def cb(wav, n, ev):
    if n > 0: buf.extend(ctypes.string_at(wav, n * 2))
    return 0
lib.espeak_Initialize.restype = ctypes.c_int
rate = lib.espeak_Initialize(2, 0, E.get_data_path().encode(), 0)   # AUDIO_OUTPUT_SYNCHRONOUS
lib.espeak_SetSynthCallback(cb)
lib.espeak_SetVoiceByName(b"cs")
lib.espeak_SetParameter(1, 165, 0)   # espeakRATE (slov/min)
lib.espeak_SetParameter(3, 48, 0)    # espeakPITCH
def synth(text, path):
    buf.clear()
    t = text.encode('utf-8')
    lib.espeak_Synth(t, len(t) + 1, 0, 0, 0, 0x01 | 0x10, None, None)   # espeakCHARS_UTF8 | espeakENDPAUSE
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(bytes(buf))
if __name__ == '__main__':
    synth(sys.argv[1], sys.argv[2]); print(rate)
