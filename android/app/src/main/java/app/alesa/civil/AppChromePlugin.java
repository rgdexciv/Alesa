package app.alesa.civil;

import android.content.res.Configuration;
import android.graphics.Color;
import android.view.View;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Paints the window behind the system bars in the app's own theme colour.
 *
 * On a WebView older than 140 Capacitor insets the page, so the status and navigation
 * bar areas show the window background. That background follows the phone's dark mode,
 * not the theme chosen in the app, which left dark icons on a dark bar when the two
 * differed. From WebView 140 the page itself draws under the bars and this is unseen.
 */
@CapacitorPlugin(name = "AppChrome")
public class AppChromePlugin extends Plugin {

    private Integer background;

    @PluginMethod
    public void setBackground(PluginCall call) {
        String color = call.getString("color");
        if (color == null) {
            call.reject("color is required, for example #ffffff");
            return;
        }
        try {
            background = Color.parseColor(color);
        } catch (IllegalArgumentException e) {
            call.reject("color must be a hex colour, for example #ffffff");
            return;
        }
        paint();
        call.resolve();
    }

    /** Capacitor puts the theme's background back on every configuration change. */
    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        paint();
    }

    private void paint() {
        if (background == null) {
            return;
        }
        final int color = background;
        final View decor = getActivity().getWindow().getDecorView();
        // Posted, so it lands after everything else that handles the same event.
        decor.post(() -> decor.setBackgroundColor(color));
    }
}
