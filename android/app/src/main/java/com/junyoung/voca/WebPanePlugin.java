package com.junyoung.voca;

import android.annotation.SuppressLint;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 영영사전 화면(#/eng-dict/:word)의 사전 사이트를 앱 화면 위에 따로 띄운 WebView 로 보여 준다.
 * 옥스퍼드 · 콜린스 사이트는 X-Frame-Options: SAMEORIGIN 이라 앱의 iframe 안에는 넣을 수 없다(2026-12-25 확인).
 *
 * show({ url, top, vw }) : 앱 화면(Capacitor WebView)의 css px 로 top 아래를 모두 덮는 판을 띄우고 url 을 연다.
 *                          vw = 앱 화면의 css 폭(window.innerWidth, 폰에서는 360) — css px → 기기 px 배율을 정한다.
 * load({ url })          : 떠 있는 판에서 다른 주소를 연다.
 * hide()                 : 판을 치우고 없앤다.
 * 'state' 사건            : { loading: boolean } — 사이트를 불러오는 동안 칩에 도는 표시를 띄우는 데 쓴다.
 */
@CapacitorPlugin(name = "WebPane")
public class WebPanePlugin extends Plugin {
    private WebView pane;

    @SuppressLint("SetJavaScriptEnabled")
    private WebView make() {
        WebView w = new WebView(getActivity());
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        // 사이트의 글자 크기는 폰 설정을 따르지 않고 100% 로 (앱 화면과 같다)
        s.setTextZoom(100);
        w.setBackgroundColor(Color.WHITE);
        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // 사이트 안의 링크는 판 안에서 연다 (http · https 만 — 다른 앱을 여는 주소는 막는다)
                String scheme = request.getUrl().getScheme();
                return !("http".equals(scheme) || "https".equals(scheme));
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                state(true);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                state(false);
            }
        });
        return w;
    }

    private void state(boolean loading) {
        JSObject r = new JSObject();
        r.put("loading", loading);
        notifyListeners("state", r);
    }

    /** 앱 화면의 css px top 을 내용 틀(android.R.id.content) 안의 기기 px 로 바꿔 판의 자리를 잡는다 */
    private void place(double top, double vw) {
        View app = getBridge().getWebView();
        ViewGroup content = getActivity().findViewById(android.R.id.content);
        int[] a = new int[2];
        int[] c = new int[2];
        app.getLocationInWindow(a);
        content.getLocationInWindow(c);
        double scale = vw > 0 ? app.getWidth() / vw : 1;
        int y = (int) Math.round((a[1] - c[1]) + top * scale);
        int h = Math.max(0, (a[1] - c[1]) + app.getHeight() - y);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(app.getWidth(), h);
        lp.leftMargin = a[0] - c[0];
        lp.topMargin = y;
        if (pane.getParent() == null) getActivity().addContentView(pane, lp);
        else pane.setLayoutParams(lp);
    }

    @PluginMethod
    public void show(PluginCall call) {
        final String url = call.getString("url", "about:blank");
        final double top = call.getDouble("top", 0.0);
        final double vw = call.getDouble("vw", 360.0);
        getActivity().runOnUiThread(() -> {
            try {
                if (pane == null) pane = make();
                place(top, vw);
                pane.setVisibility(View.VISIBLE);
                pane.loadUrl(url);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        });
    }

    @PluginMethod
    public void load(PluginCall call) {
        final String url = call.getString("url", "about:blank");
        getActivity().runOnUiThread(() -> {
            try {
                if (pane != null) pane.loadUrl(url);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        });
    }

    @PluginMethod
    public void hide(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                drop();
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        });
    }

    private void drop() {
        if (pane == null) return;
        WebView w = pane;
        pane = null;
        w.stopLoading();
        ViewGroup parent = (ViewGroup) w.getParent();
        if (parent != null) parent.removeView(w);
        w.destroy();
        state(false);
    }

    @Override
    protected void handleOnDestroy() {
        getActivity().runOnUiThread(this::drop);
    }
}
