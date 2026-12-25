package io.github.hamz4arif.littleworld;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Phone ki apni speech service: bachay ki baat sunna, aur us ka naam bolna. Kuch record ya jama nahi hota. */
@CapacitorPlugin(name = "LittleWorld", permissions = @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO }))
public class LittleWorldPlugin extends Plugin {

    private SpeechRecognizer sr;
    private boolean on = false;
    private int turn = 0;
    private TextToSpeech tts;
    private boolean ttsOk = false;
    private int sayId = 0;
    private final Map<String, PluginCall> saying = new ConcurrentHashMap<>();

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            if (status != TextToSpeech.SUCCESS) return;
            try {
                ttsOk = pickVoice();
            } catch (Exception e) {
                ttsOk = false;
            }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { finish(id, true); }
            @Override public void onError(String id) { finish(id, false); }
            @Override public void onStop(String id, boolean interrupted) { finish(id, false); }
        });
    }

    // sirf offline awaaz, taake naam phone se bahar na jaye
    private boolean pickVoice() {
        Set<Voice> all = tts.getVoices();
        if (all == null) return false;
        for (String lang : new String[] { "ur", "hi", "en" }) {
            for (Voice v : all) {
                if (v.isNetworkConnectionRequired() || v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                if (v.getLocale().getLanguage().equals(lang) && tts.setVoice(v) == TextToSpeech.SUCCESS) return true;
            }
        }
        return false;
    }

    private void finish(String id, boolean ok) {
        PluginCall c = saying.remove(id);
        if (c == null) return;
        if (ok) c.resolve(); else c.reject("tts");
    }

    @PluginMethod
    public void say(PluginCall call) {
        if (!ttsOk) { call.reject("tts"); return; }
        String id = "n" + (++sayId);
        saying.put(id, call);
        tts.setSpeechRate(call.getFloat("rate", 0.85f));
        tts.setPitch(1.2f);
        if (tts.speak(call.getString("text", ""), TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) finish(id, false);
    }

    @PluginMethod
    public void chup(PluginCall call) {
        if (tts != null) tts.stop();
        for (String id : saying.keySet()) finish(id, false);
        call.resolve();
    }

    @PluginMethod
    public void mic(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) call.resolve(new JSObject().put("ok", true));
        else requestPermissionForAlias("mic", call, "micDone");
    }

    @PermissionCallback
    private void micDone(PluginCall call) {
        call.resolve(new JSObject().put("ok", getPermissionState("mic") == PermissionState.GRANTED));
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) listen(call);
        else requestPermissionForAlias("mic", call, "startDone");
    }

    @PermissionCallback
    private void startDone(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) { listen(call); return; }
        fail("not-allowed");
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> { close(); call.resolve(); });
    }

    private void emit(String type) { notifyListeners("sr", new JSObject().put("type", type)); }

    private void fail(String error) {
        notifyListeners("sr", new JSObject().put("type", "error").put("error", error));
        emit("end");
    }

    private void close() {
        turn++;
        if (sr != null) { try { sr.destroy(); } catch (Exception ignored) {} sr = null; }
        if (on) { on = false; emit("end"); }
    }

    private void listen(PluginCall call) {
        String lang = call.getString("lang", "ur-PK");
        getActivity().runOnUiThread(() -> {
            close();
            call.resolve();
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) { fail("missing"); return; }
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
            on = true;
            try {
                sr = SpeechRecognizer.createSpeechRecognizer(getContext());
                sr.setRecognitionListener(new Ear(turn));
                sr.startListening(i);
            } catch (Exception e) {
                on = false;
                fail("missing");
            }
        });
    }

    private class Ear implements RecognitionListener {
        private final int mine;
        Ear(int t) { mine = t; }
        private boolean old() { return mine != turn; }

        private void words(Bundle b, boolean last) {
            ArrayList<String> w = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            JSArray a = new JSArray();
            if (w != null) for (String s : w) if (s != null && !s.trim().isEmpty()) a.put(s);
            if (a.length() > 0) notifyListeners("sr", new JSObject().put("type", "result").put("final", last).put("alts", a));
        }

        @Override public void onReadyForSpeech(Bundle p) { if (!old()) emit("start"); }
        @Override public void onBeginningOfSpeech() { if (!old()) emit("speechstart"); }
        @Override public void onRmsChanged(float v) {}
        @Override public void onBufferReceived(byte[] b) {}
        @Override public void onEndOfSpeech() { if (!old()) emit("speechend"); }
        @Override public void onPartialResults(Bundle b) { if (!old()) words(b, false); }
        @Override public void onEvent(int t, Bundle b) {}
        @Override public void onResults(Bundle b) { if (old()) return; words(b, true); close(); }

        @Override public void onError(int e) {
            if (old()) return;
            String m;
            switch (e) {
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: m = "not-allowed"; break;
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: m = "network"; break;
                case SpeechRecognizer.ERROR_AUDIO: m = "audio-capture"; break;
                case 12: // ERROR_LANGUAGE_NOT_SUPPORTED
                case 13: m = "language"; break; // ERROR_LANGUAGE_UNAVAILABLE
                default: m = "no-speech";
            }
            notifyListeners("sr", new JSObject().put("type", "error").put("error", m));
            close();
        }
    }

    @Override
    protected void handleOnStop() {
        super.handleOnStop();
        close();
        if (tts != null) tts.stop();
    }

    @Override
    protected void handleOnDestroy() {
        close();
        if (tts != null) tts.shutdown();
        super.handleOnDestroy();
    }
}
