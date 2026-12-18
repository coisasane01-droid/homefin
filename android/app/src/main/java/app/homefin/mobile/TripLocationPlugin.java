package app.homefin.mobile;
import android.Manifest;
import android.content.Intent;
import androidx.core.content.ContextCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
@CapacitorPlugin(name="TripLocation",permissions={@Permission(alias="location",strings={Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION}),@Permission(alias="notifications",strings={Manifest.permission.POST_NOTIFICATIONS})})
public class TripLocationPlugin extends Plugin {
 @PluginMethod public void start(PluginCall call){
 if(getPermissionState("location")!=PermissionState.GRANTED){requestPermissionForAlias("location",call,"locationResult");return;}launch(call);}
 @PermissionCallback private void locationResult(PluginCall call){if(getPermissionState("location")!=PermissionState.GRANTED){call.reject("Autorize a localização precisa.");return;}launch(call);}
 private void launch(PluginCall call){String id=call.getString("id"),secret=call.getString("secret");Long expiry=call.getLong("expiry");if(id==null||secret==null||expiry==null||expiry<=System.currentTimeMillis()){call.reject("Viagem inválida.");return;}try{Intent i=new Intent(getContext(),TripLocationService.class);String deviceId=call.getString("deviceId");if(deviceId!=null){if(!deviceId.matches("[0-9a-fA-F-]{36}")||!secret.matches("[0-9a-f]{64}")){call.reject("Ativação inválida.");return;}i.putExtra("deviceId",deviceId);i.putExtra("shareBattery",Boolean.TRUE.equals(call.getBoolean("shareBattery")));}i.putExtra("id",id);i.putExtra("secret",secret);i.putExtra("expiry",expiry.longValue());ContextCompat.startForegroundService(getContext(),i);call.resolve();}catch(Exception e){call.reject("Não foi possível iniciar GPS nativo.");}}
 @PluginMethod public void stop(PluginCall call){getContext().stopService(new Intent(getContext(),TripLocationService.class));call.resolve();}
}