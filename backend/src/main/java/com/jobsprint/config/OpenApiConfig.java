package com.jobsprint.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI jobSprintOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("JobSprint API")
                        .version("v1")
                        .description("JobSprint job search management platform REST API. "
                                + "Authentication uses HttpOnly cookies (jobsprint_access, jobsprint_refresh) "
                                + "with double-submit CSRF protection (X-XSRF-TOKEN header matching XSRF-TOKEN cookie).")
                        .contact(new Contact().name("JobSprint Engineering")))
                .components(new Components()
                        .addSecuritySchemes("cookieAuth", new SecurityScheme()
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.COOKIE)
                                .name("jobsprint_access"))
                        .addSecuritySchemes("csrfToken", new SecurityScheme()
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER)
                                .name("X-XSRF-TOKEN")));
    }
}
