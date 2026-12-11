package app.homefin.mobile;
import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.TextView;

public class SosOverlayService extends Service {
 private WindowManager wm; private TextView button;
 @Override public IBinder onBind(Intent intent){return null;}
 @Override public int onStartCommand(Intent intent,int flags,int startId){
  if(intent!=null && "STOP".equals(intent.getAction())){stopSelf();return START_NOT_STICKY;}
  if(!Settings.canDrawOverlays(this)){stopSelf();return START_NOT_STICKY;}
  NotificationManager nm=getSystemService(NotificationManager.class);
  if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel("homefin_sos_overlay","Botão SOS ativo",NotificationManager.IMPORTANCE_LOW));
  PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,SosOverlayService.class).setAction("STOP"),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  Notification.Builder nb=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,"homefin_sos_overlay"):new Notification.Builder(this);
  startForeground(701,nb.setSmallIcon(android.R.drawable.ic_dialog_alert).setContentTitle("HomeFin SOS ativo").setContentText("Botão flutuante disponível").setOngoing(true).addAction(android.R.drawable.ic_menu_close_clear_cancel,"Desativar",stop).build());
  if(button!=null)return START_NOT_STICKY;
  wm=(WindowManager)getSystemService(WINDOW_SERVICE);
  button=new TextView(this);button.setText("SOS");button.setTextColor(Color.WHITE);button.setTextSize(18);button.setGravity(Gravity.CENTER);button.setTypeface(null,1);button.setContentDescription("Abrir SOS familiar");
  GradientDrawable bg=new GradientDrawable();bg.setColor(0xffb91c1c);bg.setShape(GradientDrawable.OVAL);bg.setStroke(3,Color.WHITE);button.setBackground(bg);
  int size=(int)(58*getResources().getDisplayMetrics().density);
  WindowManager.LayoutParams p=new WindowManager.LayoutParams(size,size,Build.VERSION.SDK_INT>=26?WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY:WindowManager.LayoutParams.TYPE_PHONE,WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,PixelFormat.TRANSLUCENT);
  p.gravity=Gravity.TOP|Gravity.LEFT;p.x=getResources().getDisplayMetrics().widthPixels-size;p.y=300;
  button.setOnTouchListener(new View.OnTouchListener(){float x,y;int px,py;boolean moved;public boolean onTouch(View v,android.view.MotionEvent e){switch(e.getAction()){case MotionEvent.ACTION_DOWN:x=e.getRawX();y=e.getRawY();px=p.x;py=p.y;moved=false;return true;case MotionEvent.ACTION_MOVE:float dx=e.getRawX()-x,dy=e.getRawY()-y;if(Math.abs(dx)+Math.abs(dy)>12)moved=true;if(moved){p.x=Math.max(0,Math.min(getResources().getDisplayMetrics().widthPixels-size,px+(int)dx));p.y=Math.max(0,Math.min(getResources().getDisplayMetrics().heightPixels-size,py+(int)dy));wm.updateViewLayout(button,p);}return true;case MotionEvent.ACTION_UP:if(!moved){Intent launch=new Intent(SosOverlayService.this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("homefin_sos",true);startActivity(launch);}return true;default:return false;}}});
  try{wm.addView(button,p);}catch(Exception e){button=null;stopSelf();}
  return START_NOT_STICKY;
 }
 @Override public void onDestroy(){if(button!=null&&wm!=null){try{wm.removeView(button);}catch(Exception ignored){}}button=null;stopForeground(true);super.onDestroy();}
}
