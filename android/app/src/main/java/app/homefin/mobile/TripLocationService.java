package app.homefin.mobile;
import android.app.*;
import android.content.*;
import android.location.*;
import android.os.*;
import android.Manifest;
import android.content.pm.PackageManager;
import org.json.JSONObject;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
public class TripLocationService extends Service implements LocationListener {
 private LocationManager manager; private volatile String id,secret; private volatile long expiry; private long last; private volatile String deviceId; private volatile boolean active,shareBattery; private String lastBatteryNotice="";
 private final ExecutorService worker=new ThreadPoolExecutor(1,1,0L,TimeUnit.MILLISECONDS,new ArrayBlockingQueue<Runnable>(1),new ThreadPoolExecutor.DiscardOldestPolicy());
 private final ExecutorService batteryWorker=new ThreadPoolExecutor(1,1,0L,TimeUnit.MILLISECONDS,new ArrayBlockingQueue<Runnable>(1),new ThreadPoolExecutor.DiscardOldestPolicy());
 private final Handler handler=new Handler(Looper.getMainLooper());
 private final Runnable batteryTick=new Runnable(){@Override public void run(){
   if(!active||!shareBattery||deviceId==null||System.currentTimeMillis()>=expiry)return;
   sendTripBattery();handler.postDelayed(this,45000);
 }};
 private void sendTripBattery(){
   final String trip=id,credential=secret,device=deviceId;
   if(trip==null||credential==null||device==null)return;
   final Intent info;
   try{info=registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED));}catch(Exception e){return;}
   if(info==null)return;
   int raw=info.getIntExtra(BatteryManager.EXTRA_LEVEL,-1),scale=info.getIntExtra(BatteryManager.EXTRA_SCALE,-1);
   if(raw<0||scale<=0||raw>scale)return;
   final int level=Math.round(100f*raw/scale);
   int state=info.getIntExtra(BatteryManager.EXTRA_STATUS,BatteryManager.BATTERY_STATUS_UNKNOWN);
   final Boolean charging=state==BatteryManager.BATTERY_STATUS_UNKNOWN?null:state==BatteryManager.BATTERY_STATUS_CHARGING||state==BatteryManager.BATTERY_STATUS_FULL;
   // Reuse the existing foreground notification; no real emergency alert is sent.
   String notice=level<=10?"Bateria crítica ("+level+"%)":level<=20?"Bateria baixa ("+level+"%)":"Compartilhando localização autorizada";
   if(Boolean.TRUE.equals(charging)&&level<=20)notice+=" · carregando";
   if(!notice.equals(lastBatteryNotice)){
     lastBatteryNotice=notice;
     try{NotificationManager nm=getSystemService(NotificationManager.class);nm.notify(831,tripNotification(notice));}catch(Exception ignored){}
   }
   batteryWorker.execute(()->{
     if(!active||!shareBattery||!trip.equals(id)||!credential.equals(secret)||System.currentTimeMillis()>=expiry)return;
     HttpURLConnection c=null;
     try{
       JSONObject data=new JSONObject();data.put("action","sos-independent-trip-battery");data.put("deviceId",device);data.put("secret",credential);data.put("tripId",trip);data.put("level",level);if(charging!=null)data.put("charging",charging);
       c=(HttpURLConnection)new URL("https://homefin-git-feature-sos-sms-test-coisasane01-droids-projects.vercel.app/api/family-data?mode=virtual-cards").openConnection();
       c.setInstanceFollowRedirects(false);c.setConnectTimeout(8000);c.setReadTimeout(8000);c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
       try(java.io.OutputStream out=c.getOutputStream()){out.write(data.toString().getBytes(StandardCharsets.UTF_8));}
       int status=c.getResponseCode();
       if(status==401||status==403)handler.post(()->{if(trip.equals(id)&&credential.equals(secret))stopSelf();});
     }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
   });
 }
 private Notification tripNotification(String message){
   PendingIntent stop=PendingIntent.getService(this,31,new Intent(this,TripLocationService.class).setAction("STOP"),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
   Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,"homefin_trip"):new Notification.Builder(this);
   return b.setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle("HomeFin · Viagem ativa").setContentText(message).setOngoing(true).setOnlyAlertOnce(true).addAction(android.R.drawable.ic_menu_close_clear_cancel,"Parar GPS",stop).build();
 }
 private final Runnable expire=()->stopSelf();
 @Override public IBinder onBind(Intent i){return null;}
 @Override public int onStartCommand(Intent i,int flags,int startId){
 if(i==null||"STOP".equals(i.getAction())){stopSelf();return START_NOT_STICKY;}
 id=i.getStringExtra("id");secret=i.getStringExtra("secret");expiry=i.getLongExtra("expiry",0);deviceId=i.getStringExtra("deviceId");shareBattery=deviceId!=null&&i.getBooleanExtra("shareBattery",false);lastBatteryNotice="";last=0;handler.removeCallbacks(batteryTick);
 if(id==null||secret==null||expiry<=System.currentTimeMillis()){stopSelf();return START_NOT_STICKY;}
 NotificationManager nm=getSystemService(NotificationManager.class);
 if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel("homefin_trip","Viagem HomeFin",NotificationManager.IMPORTANCE_LOW));
 startForeground(831,tripNotification("Compartilhando localização autorizada"));
 if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){stopSelf();return START_NOT_STICKY;}
 try{manager=getSystemService(LocationManager.class);manager.removeUpdates(this);active=true;manager.requestLocationUpdates(LocationManager.GPS_PROVIDER,10000,0,this);handler.removeCallbacks(expire);handler.postDelayed(expire,expiry-System.currentTimeMillis());if(shareBattery)handler.post(batteryTick);}catch(Exception e){stopSelf();}
 return START_NOT_STICKY;
 }
 @Override public void onLocationChanged(Location l){
 long now=System.currentTimeMillis();if(!active||now>=expiry){stopSelf();return;}if(now-last<10000)return;last=now;
 final String trip=id,credential=secret,device=deviceId;
 worker.execute(()->{if(!active||!trip.equals(id)||!credential.equals(secret))return;HttpURLConnection c=null;try{
 JSONObject data=new JSONObject();data.put("action","protection-update");data.put("id",trip);data.put("nativeSecret",credential);data.put("consent",true);data.put("latitude",l.getLatitude());data.put("longitude",l.getLongitude());data.put("accuracy",l.getAccuracy());if(l.hasSpeed())data.put("speed",l.getSpeed());BatteryManager bm=getSystemService(BatteryManager.class);int battery=bm==null?-1:bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);if(battery>=0&&battery<=100)data.put("battery",battery);
 if(device!=null){if(l.getAccuracy()>1000)return;JSONObject position=new JSONObject();position.put("latitude",l.getLatitude());position.put("longitude",l.getLongitude());position.put("accuracy",l.getAccuracy());if(l.hasBearing())position.put("heading",l.getBearing());if(l.hasSpeed())position.put("speed",l.getSpeed());data=new JSONObject();data.put("action","sos-independent-trip-update");data.put("deviceId",device);data.put("secret",credential);data.put("tripId",trip);data.put("location",position);}
 c=(HttpURLConnection)new URL((device==null?"https://homefinapp.vercel.app":"https://homefin-git-feature-sos-sms-test-coisasane01-droids-projects.vercel.app")+"/api/family-data?mode=virtual-cards").openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(8000);c.setReadTimeout(8000);c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");try(java.io.OutputStream out=c.getOutputStream()){out.write(data.toString().getBytes(StandardCharsets.UTF_8));}int status=c.getResponseCode();boolean arrived=false;if(status==200){try(java.io.BufferedReader reader=new java.io.BufferedReader(new java.io.InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8))){StringBuilder body=new StringBuilder();String line;while((line=reader.readLine())!=null&&body.length()<8192)body.append(line);arrived=new JSONObject(body.toString()).optBoolean("arrived",false);}}if(arrived||status==401||status==403||status==404)handler.post(()->{if(trip.equals(id)&&credential.equals(secret))stopSelf();});
 }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}});
 }
 @Override public void onProviderEnabled(String p){} @Override public void onProviderDisabled(String p){} @Override public void onStatusChanged(String p,int s,Bundle b){}
 @Override public void onDestroy(){active=false;handler.removeCallbacksAndMessages(null);if(manager!=null)manager.removeUpdates(this);worker.shutdownNow();batteryWorker.shutdownNow();stopForeground(true);super.onDestroy();}
}