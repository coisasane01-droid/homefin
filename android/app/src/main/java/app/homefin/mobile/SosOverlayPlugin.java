package app.homefin.mobile;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
@CapacitorPlugin(name="SosOverlay")
public class SosOverlayPlugin extends Plugin {
 @PluginMethod public void permission(PluginCall call){JSObject result=new JSObject();result.put("allowed",Settings.canDrawOverlays(getContext()));call.resolve(result);}
 @PluginMethod public void requestPermission(PluginCall call){try{getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,Uri.parse("package:"+getContext().getPackageName())));call.resolve();}catch(Exception e){call.reject("Não foi possível abrir a permissão.");}}
 @PluginMethod public void start(PluginCall call){if(!Settings.canDrawOverlays(getContext())){call.reject("Autorize a sobreposição primeiro.");return;}try{ContextCompat.startForegroundService(getContext(),new Intent(getContext(),SosOverlayService.class));call.resolve();}catch(Exception e){call.reject("Não foi possível iniciar o SOS externo.");}}
 @PluginMethod public void stop(PluginCall call){getContext().stopService(new Intent(getContext(),SosOverlayService.class));call.resolve();}
}
