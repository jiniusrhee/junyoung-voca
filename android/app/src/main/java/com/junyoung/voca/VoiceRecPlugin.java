package com.junyoung.voca;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import java.util.ArrayList;

/**
 * 폰의 음성 인식기(SpeechRecognizer)로 한 번 듣는다 — 핸즈프리 학습용.
 * 커뮤니티 플러그인으로는 할 수 없던 것들:
 *   - cancel(): 진짜 취소 (마이크를 바로 놓고, 늦은 결과가 오지 않는다). stop() 은 "지금까지 들은 것으로 마무리"이고 바로 답한다.
 *   - 인식기를 다시 쓴다 (조용히 끝난 뒤 0.2초마다 다시 듣는데, 매번 부수고 새로 만들면 'busy' 오류가 잦다). 취소 · 오류 뒤에만 새로 만든다.
 *   - silenceMs: 말이 끝난 뒤 인식을 끝내기까지 기다리는 길이 (설정 '음성 인식 대기시간'). 인식기에 주는 귀띔이라 기기에 따라 무시될 수 있다.
 *   - 오류는 이름으로 알려 준다: no-speech · no-match · busy · client · network · audio · server · not-allowed · unsupported · cancelled
 *
 *   start({ lang, maxResults, silenceMs? }) → 결과가 오면 { matches: [...] }, 아니면 reject(이름). 말소리가 시작되면 'speech' 사건.
 *   stop() · cancel() · available() → { available }
 *   권한: checkPermissions() / requestPermissions() → { mic: 'granted' | 'denied' | 'prompt' }
 */
@CapacitorPlugin(name = "VoiceRec", permissions = { @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "mic") })
public class VoiceRecPlugin extends Plugin {
    private SpeechRecognizer rec;
    /** start() 를 부른 쪽 — 결과나 오류가 올 때까지 들고 있는다 */
    private PluginCall pending;
    /** 듣기마다 하나씩 오르는 번호: 지난 듣기의 콜백은 버린다 */
    private int session = 0;
    /** 취소 · 오류 뒤에는 인식기를 새로 만든다 */
    private boolean dirty = false;

    @PluginMethod
    public void available(PluginCall call) {
        JSObject r = new JSObject();
        r.put("available", SpeechRecognizer.isRecognitionAvailable(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void start(final PluginCall call) {
        if (getPermissionState("mic") != PermissionState.GRANTED) {
            call.reject("not-allowed");
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            call.reject("unsupported");
            return;
        }
        final String lang = call.getString("lang", "en-US");
        final int max = call.getInt("maxResults", 5);
        final Integer silenceMs = call.getInt("silenceMs");
        getActivity().runOnUiThread(() -> {
            try {
                // 앞의 듣기가 아직 열려 있으면 그쪽은 취소로 끝낸다
                if (pending != null) {
                    dirty = true;
                    settle(null, "cancelled");
                }
                final int my = ++session;
                if (rec != null && dirty) {
                    try {
                        rec.cancel();
                        rec.destroy();
                    } catch (Exception ignored) {
                        // 이미 죽은 인식기
                    }
                    rec = null;
                }
                if (rec == null) rec = SpeechRecognizer.createSpeechRecognizer(getContext());
                dirty = false;
                rec.setRecognitionListener(new Listener(my));
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
                i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, max);
                i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
                i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
                if (silenceMs != null && silenceMs > 0) {
                    i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, (long) silenceMs);
                    i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, (long) Math.max(300, silenceMs * 2 / 3));
                }
                pending = call;
                rec.startListening(i);
            } catch (Exception e) {
                dirty = true;
                if (pending == call) pending = null;
                call.reject("client");
            }
        });
    }

    /** 지금까지 들은 것으로 마무리해 달라고 한다 (결과 · 오류는 start() 쪽으로 간다) */
    @PluginMethod
    public void stop(final PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                if (rec != null && pending != null) rec.stopListening();
            } catch (Exception ignored) {
                dirty = true;
            }
            call.resolve();
        });
    }

    /** 듣던 것을 버린다: 마이크를 바로 놓고, 기다리던 start() 는 'cancelled' 로 끝난다 */
    @PluginMethod
    public void cancel(final PluginCall call) {
        getActivity().runOnUiThread(() -> {
            abort();
            call.resolve();
        });
    }

    private void abort() {
        session++;
        if (rec != null && pending != null) {
            try {
                rec.cancel();
            } catch (Exception ignored) {
                // 이미 멈춘 인식기
            }
            dirty = true;
        }
        settle(null, "cancelled");
    }

    private void settle(JSObject ok, String err) {
        PluginCall c = pending;
        pending = null;
        if (c == null) return;
        if (ok != null) c.resolve(ok);
        else c.reject(err);
    }

    private static String name(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
            case SpeechRecognizer.ERROR_NETWORK:
                return "network";
            case SpeechRecognizer.ERROR_AUDIO:
                return "audio";
            case SpeechRecognizer.ERROR_SERVER:
            case 11: // ERROR_SERVER_DISCONNECTED
                return "server";
            case SpeechRecognizer.ERROR_CLIENT:
                return "client";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "no-speech";
            case SpeechRecognizer.ERROR_NO_MATCH:
                return "no-match";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
            case 10: // ERROR_TOO_MANY_REQUESTS
                return "busy";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "not-allowed";
            case 12: // ERROR_LANGUAGE_NOT_SUPPORTED
            case 13: // ERROR_LANGUAGE_UNAVAILABLE
                return "unsupported";
            default:
                return "unknown-" + code;
        }
    }

    private class Listener implements RecognitionListener {
        private final int my;

        Listener(int my) {
            this.my = my;
        }

        @Override
        public void onResults(Bundle b) {
            if (my != session) return;
            ArrayList<String> m = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            JSArray arr = new JSArray();
            if (m != null) for (String s : m) arr.put(s);
            JSObject r = new JSObject();
            r.put("matches", arr);
            settle(r, null);
        }

        @Override
        public void onError(int code) {
            if (my != session) return;
            // 조용히 끝난 것(말 없음 · 일치 없음)이 아니면 다음에는 인식기를 새로 만든다
            if (code != SpeechRecognizer.ERROR_SPEECH_TIMEOUT && code != SpeechRecognizer.ERROR_NO_MATCH) dirty = true;
            settle(null, name(code));
        }

        @Override
        public void onReadyForSpeech(Bundle params) {}

        /** 말소리가 들리기 시작했다 → 웹에 알린다 (시간이 다 됐을 때 말하는 중이면 끊지 않으려고) */
        @Override
        public void onBeginningOfSpeech() {
            if (my != session) return;
            notifyListeners("speech", new JSObject());
        }

        @Override
        public void onRmsChanged(float rmsdB) {}

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onPartialResults(Bundle partialResults) {}

        @Override
        public void onEvent(int eventType, Bundle params) {}
    }

    /** 앱이 뒤로 가면 마이크를 놓는다 */
    @Override
    protected void handleOnPause() {
        getActivity().runOnUiThread(this::abort);
    }

    @Override
    protected void handleOnDestroy() {
        try {
            if (rec != null) {
                rec.cancel();
                rec.destroy();
            }
        } catch (Exception ignored) {
            // 끝나는 중
        }
        rec = null;
    }
}
