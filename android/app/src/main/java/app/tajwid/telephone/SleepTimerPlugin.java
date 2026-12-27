package app.tajwid.telephone;

import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import ee.forgr.audio.NativeAudio;
import java.util.function.BiConsumer;

/**
 * Minuterie de sommeil. Elle vit ici, et non dans la page, parce que la page peut être figée
 * quand l'écran est verrouillé alors que l'app continue de lire le son.
 */
@CapacitorPlugin(name = "SleepTimer")
public class SleepTimerPlugin extends Plugin {

    /** Le son baisse doucement pendant les dernières secondes. */
    private static final long FADE_MS = 20_000;
    /** Au-delà, l'app dormait (lecture déjà en pause) : on n'arrête pas une lecture reprise depuis. */
    private static final long LATEST_MS = 30_000;

    private final Handler handler = new Handler(Looper.getMainLooper());
    /** Le travail se fait sur le fil des modules Capacitor, comme les ordres de la page. */
    private final Runnable ticker = () -> getBridge().execute(this::tick);
    private boolean active = false;
    private boolean faded = false;
    private long endsAt = 0;

    @PluginMethod
    public void start(PluginCall call) {
        Double end = call.getDouble("endsAt");
        if (end == null) {
            call.reject("endsAt manque");
            return;
        }
        clear();
        endsAt = end.longValue();
        active = true;
        handler.postDelayed(ticker, 1000);
        call.resolve();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        clear();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        handler.removeCallbacks(ticker);
    }

    private void tick() {
        if (!active) return;
        long remaining = endsAt - System.currentTimeMillis();
        if (remaining > 0) {
            if (remaining <= FADE_MS) {
                faded = true;
                setVolume((double) remaining / FADE_MS);
            }
            handler.removeCallbacks(ticker);
            handler.postDelayed(ticker, 1000);
            return;
        }
        if (remaining > -LATEST_MS) {
            send(NativeAudio::pause, new JSObject());
            // Le module garde le volume du moment de la pause pour la reprise : on remet 1, puis on le lui redonne.
            setVolume(1);
            send(NativeAudio::pause, new JSObject());
            faded = false;
        }
        clear();
    }

    private void clear() {
        active = false;
        handler.removeCallbacks(ticker);
        if (faded) {
            faded = false;
            setVolume(1);
        }
    }

    private void setVolume(double volume) {
        JSObject options = new JSObject();
        options.put("volume", volume);
        send(NativeAudio::setVolume, options);
    }

    /** Donne un ordre au module audio pour la sourate en cours, comme le ferait la page. */
    private void send(BiConsumer<NativeAudio, PluginCall> method, JSObject options) {
        PluginHandle handle = getBridge().getPlugin("NativeAudio");
        if (handle == null || !(handle.getInstance() instanceof NativeAudio)) return;
        NativeAudio audio = (NativeAudio) handle.getInstance();
        InternalCall state = new InternalCall(new JSObject());
        audio.getQueueState(state);
        String assetId = state.result.getString("assetId", "");
        if (assetId == null || assetId.isEmpty()) return;
        options.put("assetId", assetId);
        method.accept(audio, new InternalCall(options));
    }

    /** Appel lancé par l'app elle-même : la réponse ne repart pas vers la page. */
    private static class InternalCall extends PluginCall {

        JSObject result = new JSObject();

        InternalCall(JSObject options) {
            super(null, "NativeAudio", CALLBACK_ID_DANGLING, "sleepTimer", options);
        }

        @Override
        public void resolve(JSObject data) {
            result = data;
        }

        @Override
        public void resolve() {}

        @Override
        public void reject(String msg, String code, Exception ex, JSObject data) {
            Logger.warn("SleepTimer", msg == null ? "erreur" : msg);
        }
    }
}
