package com.twinblade.coach;

import android.content.Context;
import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** Each JS bridge is restricted to its own packaged top-level document. */
class LocalClient extends WebViewClient {
    static final String ORIGIN = "https://appassets.androidplatform.net/";
    private final AssetManager assets;
    private final String entry;

    LocalClient(Context context, String page) {
        assets = context.getApplicationContext().getAssets();
        entry = ORIGIN + page;
    }

    static void configure(WebView view, String page) {
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setGeolocationEnabled(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        view.setWebViewClient(new LocalClient(view.getContext(), page));
    }

    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return !request.isForMainFrame() || !entry.equals(request.getUrl().toString());
    }

    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!"GET".equals(request.getMethod()) || !uri.toString().startsWith(ORIGIN) ||
                (request.isForMainFrame() && !entry.equals(uri.toString()))) return missing();
        String path = uri.getPath();
        if (path == null || path.length() < 2 || path.contains("..") || path.contains("\\")
                || path.contains("//") || path.indexOf(0) >= 0) return missing();
        String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        switch (ext) {
            case "html": mime = "text/html"; break;
            case "css": mime = "text/css"; break;
            case "js": case "mjs": mime = "application/javascript"; break;
            case "json": mime = "application/json"; break;
            case "svg": mime = "image/svg+xml"; break;
            case "woff2": mime = "font/woff2"; break;
            default: if (mime == null) mime = "application/octet-stream";
        }
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        headers.put("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; "
                + "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; "
                + "frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
        try {
            String encoding = mime.startsWith("text/") || mime.startsWith("application/j") ? "UTF-8" : null;
            return new WebResourceResponse(mime, encoding, 200, "OK", headers, assets.open(path.substring(1)));
        } catch (IOException notFound) {
            return missing();
        }
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null,
                new ByteArrayInputStream(new byte[0]));
    }
}
