package com.jobsprint.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.ArrayList;
import java.util.List;

@ConfigurationProperties(prefix = "jobsprint")
public class AppProperties {

    private String appBaseUrl = "http://localhost:5173";
    private final Cors cors = new Cors();
    private final Security security = new Security();
    private final Mail mail = new Mail();
    private final Storage storage = new Storage();
    private final Seed seed = new Seed();
    private final Scheduler scheduler = new Scheduler();
    private final Ai ai = new Ai();

    public String getAppBaseUrl() { return appBaseUrl; }
    public void setAppBaseUrl(String appBaseUrl) { this.appBaseUrl = appBaseUrl; }
    public Cors getCors() { return cors; }
    public Security getSecurity() { return security; }
    public Mail getMail() { return mail; }
    public Storage getStorage() { return storage; }
    public Seed getSeed() { return seed; }
    public Scheduler getScheduler() { return scheduler; }
    public Ai getAi() { return ai; }

    public static class Cors {
        private List<String> allowedOrigins = new ArrayList<>(List.of("http://localhost:5173"));
        public List<String> getAllowedOrigins() { return allowedOrigins; }
        public void setAllowedOrigins(List<String> allowedOrigins) { this.allowedOrigins = allowedOrigins; }
    }

    public static class Security {
        private String jwtSecret;
        private long accessExpirationMinutes = 15;
        private long refreshExpirationDays = 14;
        private boolean cookieSecure = false;
        private String cookieSameSite = "Lax";
        private final RateLimit rateLimit = new RateLimit();

        public String getJwtSecret() { return jwtSecret; }
        public void setJwtSecret(String jwtSecret) { this.jwtSecret = jwtSecret; }
        public long getAccessExpirationMinutes() { return accessExpirationMinutes; }
        public void setAccessExpirationMinutes(long accessExpirationMinutes) { this.accessExpirationMinutes = accessExpirationMinutes; }
        public long getRefreshExpirationDays() { return refreshExpirationDays; }
        public void setRefreshExpirationDays(long refreshExpirationDays) { this.refreshExpirationDays = refreshExpirationDays; }
        public boolean isCookieSecure() { return cookieSecure; }
        public void setCookieSecure(boolean cookieSecure) { this.cookieSecure = cookieSecure; }
        public String getCookieSameSite() { return cookieSameSite; }
        public void setCookieSameSite(String cookieSameSite) { this.cookieSameSite = cookieSameSite; }
        public RateLimit getRateLimit() { return rateLimit; }

        public static class RateLimit {
            private boolean enabled = true;
            private int authRequestsPerMinute = 20;
            public boolean isEnabled() { return enabled; }
            public void setEnabled(boolean enabled) { this.enabled = enabled; }
            public int getAuthRequestsPerMinute() { return authRequestsPerMinute; }
            public void setAuthRequestsPerMinute(int authRequestsPerMinute) { this.authRequestsPerMinute = authRequestsPerMinute; }
        }
    }

    public static class Mail {
        private boolean enabled = false;
        private String from = "no-reply@jobsprint.local";
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
        public String getFrom() { return from; }
        public void setFrom(String from) { this.from = from; }
    }

    public static class Storage {
        private String uploadDir = "./data/uploads";
        private long maxAvatarSizeBytes = 2_097_152;
        public String getUploadDir() { return uploadDir; }
        public void setUploadDir(String uploadDir) { this.uploadDir = uploadDir; }
        public long getMaxAvatarSizeBytes() { return maxAvatarSizeBytes; }
        public void setMaxAvatarSizeBytes(long maxAvatarSizeBytes) { this.maxAvatarSizeBytes = maxAvatarSizeBytes; }
    }

    public static class Seed {
        private boolean enabled = false;
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
    }

    public static class Scheduler {
        private boolean enabled = true;
        private String reminderCron = "0 */15 * * * *";
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
        public String getReminderCron() { return reminderCron; }
        public void setReminderCron(String reminderCron) { this.reminderCron = reminderCron; }
    }

    public static class Ai {
        private boolean enabled = false;
        private String provider = "openai-compatible";
        private String apiUrl = "";
        private String apiKey = "";
        private String model = "gpt-4o-mini";

        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
        public String getProvider() { return provider; }
        public void setProvider(String provider) { this.provider = provider; }
        public String getApiUrl() { return apiUrl; }
        public void setApiUrl(String apiUrl) { this.apiUrl = apiUrl; }
        public String getApiKey() { return apiKey; }
        public void setApiKey(String apiKey) { this.apiKey = apiKey; }
        public String getModel() { return model; }
        public void setModel(String model) { this.model = model; }
    }
}
