package app.homefin.mobile;
import android.os.Bundle;
import android.content.Intent;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
 @Override public void onCreate(Bundle state){registerPlugin(SosOverlayPlugin.class);registerPlugin(TripLocationPlugin.class);super.onCreate(state);openSos(getIntent());}
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);openSos(intent);}
 private void openSos(Intent intent){if(intent==null||!intent.getBooleanExtra("homefin_sos",false))return;intent.removeExtra("homefin_sos");if(getBridge()!=null&&getBridge().getWebView()!=null)getBridge().getWebView().postDelayed(()->getBridge().getWebView().evaluateJavascript("window.location.hash='/family-protection?sos=1';",null),1200);}
}
