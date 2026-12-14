package com.ejednevnik.app;

/**
 * Java configuration helper shared by the Android WebView container.
 * Keeps URL normalization and the emulator default out of Kotlin UI code.
 */
public final class AppConfig {
    public static final String DEFAULT_SERVER_URL = "http://10.0.2.2:3001";

    private AppConfig() {
    }

    public static String normalizeUrl(String raw) {
        if (raw == null) {
            return null;
        }
        String value = raw.trim();
        if (value.isEmpty()) {
            return null;
        }
        if (!value.contains("://")) {
            value = "http://" + value;
        }
        while (value.endsWith("/")) {
            value = value.substring(0, value.length() - 1);
        }
        String lower = value.toLowerCase();
        if (!lower.startsWith("http://") && !lower.startsWith("https://")) {
            return null;
        }
        int schemeEnd = value.indexOf("://") + 3;
        int pathStart = value.indexOf('/', schemeEnd);
        String authority = pathStart < 0
                ? value.substring(schemeEnd)
                : value.substring(schemeEnd, pathStart);
        if (authority.isEmpty()) {
            return null;
        }
        return value;
    }
}
